import crypto from "node:crypto";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type { LlmClient } from "../ai/llmClient.js";
import { createApp } from "../app.js";
import { signAuthToken } from "../auth/jwt.js";
import type { UserRole } from "../auth/types.js";
import { BallSimulatorService } from "../simulator/service.js";
import { InMemoryMatchStore } from "../testing/inMemoryMatchStore.js";
import { SlidingWindowRateLimiter } from "./rateLimit.js";
import type { ChatMessageRecord, ChatStore } from "./store.js";

class InMemoryChatStore implements ChatStore {
  messages: ChatMessageRecord[] = [];

  async create(input: {
    matchId: string;
    userId: string;
    userName: string;
    userRole: UserRole;
    text: string;
  }): Promise<ChatMessageRecord> {
    const record: ChatMessageRecord = {
      id: crypto.randomUUID(),
      ...input,
      createdAt: new Date().toISOString(),
    };
    this.messages.push(record);
    return record;
  }

  async listRecent(matchId: string, limit = 60): Promise<ChatMessageRecord[]> {
    return this.messages.filter((m) => m.matchId === matchId).slice(-limit);
  }
}

describe("fan chat, rate limiting, and moderation", () => {
  it("enforces 5 messages per 10 seconds sliding window", () => {
    let fakeNow = 1000;
    const limiter = new SlidingWindowRateLimiter(5, 10_000, () => fakeNow);

    for (let i = 0; i < 5; i++) {
      expect(limiter.check("demo:u1").allowed).toBe(true);
      fakeNow += 500;
    }

    const sixth = limiter.check("demo:u1");
    expect(sixth.allowed).toBe(false);
    expect(sixth.retryAfterMs).toBeGreaterThan(0);

    // Advance past the oldest message window (1000 + 10000 = 11000)
    fakeNow = 11_001;
    expect(limiter.check("demo:u1").allowed).toBe(true);
  });

  it("allows cheering, broadcasts live, blocks abuse with 422, and rate limits at 429", async () => {
    const matchStore = new InMemoryMatchStore();
    const chatStore = new InMemoryChatStore();
    const sim = new BallSimulatorService(matchStore);
    await sim.ensureDemoMatch("BLITZ_2");

    const broadcasted: ChatMessageRecord[] = [];
    const mockLlm: LlmClient = {
      isConfigured: () => true,
      generate: vi.fn(async (prompt: string) => {
        if (prompt.includes("worthless loser")) {
          return {
            text: JSON.stringify({
              allowed: false,
              reason: "Targeted personal insult is not allowed.",
            }),
            provider: "gemini" as const,
          };
        }
        return {
          text: JSON.stringify({ allowed: true }),
          provider: "gemini" as const,
        };
      }),
    };

    const app = createApp({
      matchStore,
      chatStore,
      llm: mockLlm,
      simulator: sim,
      onChatMessage: (_matchId, msg) => {
        broadcasted.push(msg);
      },
    });

    const fanToken = signAuthToken({
      sub: "fan-1",
      email: "fan@krikbuzz.live",
      name: "Priya",
      role: "fan",
    });

    // Normal message -> 201 and broadcasted
    const ok = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "What a cover drive by Kohli!" });
    expect(ok.status).toBe(201);
    expect(broadcasted).toHaveLength(1);

    // Blatant rule-based abuse -> 422, NOT stored/broadcasted
    const ruleBlocked = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "You fucking idiot" });
    expect(ruleBlocked.status).toBe(422);
    expect(broadcasted).toHaveLength(1);

    // Nuanced AI-detected abuse -> 422, NOT stored/broadcasted
    const aiBlocked = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "You are a worthless loser get off the pitch" });
    expect(aiBlocked.status).toBe(422);
    expect(aiBlocked.body.source).toBe("ai");
    expect(broadcasted).toHaveLength(1);

    // Send 2 more allowed messages (already hit rate limiter 3 times above: 5 total allowed in window)
    const msg4 = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Come on Bumrah!" });
    const msg5 = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Huge over coming up!" });
    expect(msg4.status).toBe(201);
    expect(msg5.status).toBe(201);

    // 6th message within 10s -> 429
    const rateLimited = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Too fast!" });
    expect(rateLimited.status).toBe(429);

    // Only the 3 clean messages should be stored
    const history = await request(app).get("/api/matches/demo/chat");
    expect(history.status).toBe(200);
    expect(history.body.messages).toHaveLength(3);
  });

  it("broadcasts valid crowd reactions and rejects invalid emojis", async () => {
    const matchStore = new InMemoryMatchStore();
    const chatStore = new InMemoryChatStore();
    const sim = new BallSimulatorService(matchStore);
    await sim.ensureDemoMatch("BLITZ_2");

    const received: string[] = [];
    const app = createApp({
      matchStore,
      chatStore,
      simulator: sim,
      onReaction: (_matchId, emoji) => {
        received.push(emoji);
      },
    });

    const ok = await request(app).post("/api/matches/demo/reactions").send({ emoji: "🔥" });
    expect(ok.status).toBe(201);
    expect(received).toEqual(["🔥"]);

    const bad = await request(app).post("/api/matches/demo/reactions").send({ emoji: "DROP TABLE" });
    expect(bad.status).toBe(400);
  });
});
