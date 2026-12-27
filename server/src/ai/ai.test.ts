import crypto from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { BallSimulatorService } from "../simulator/service.js";
import { InMemoryMatchStore } from "../testing/inMemoryMatchStore.js";
import { askTheMatch, buildGroundedFacts, verifyNumbersGrounded } from "./askMatch.js";
import { generateBallCommentary } from "./commentary.js";
import { generateInningsSummary } from "./inningsSummary.js";
import type { LlmClient } from "./llmClient.js";
import type { InningsSummaryRecord, InningsSummaryStore } from "./summaryStore.js";

class InMemorySummaryStore implements InningsSummaryStore {
  rows: InningsSummaryRecord[] = [];

  async upsert(input: Omit<InningsSummaryRecord, "id" | "createdAt">): Promise<InningsSummaryRecord> {
    const existing = this.rows.find(
      (r) =>
        r.matchId === input.matchId &&
        r.cycleNumber === input.cycleNumber &&
        r.innings === input.innings
    );
    if (existing) {
      Object.assign(existing, input);
      return existing;
    }
    const created: InningsSummaryRecord = {
      id: crypto.randomUUID(),
      ...input,
      createdAt: new Date().toISOString(),
    };
    this.rows.push(created);
    return created;
  }

  async listByMatch(matchId: string, cycleNumber?: number): Promise<InningsSummaryRecord[]> {
    return this.rows.filter(
      (r) => r.matchId === matchId && (cycleNumber === undefined || r.cycleNumber === cycleNumber)
    );
  }
}

describe("AI commentary, grounded Ask the Match, and innings summary", () => {
  it("generates single-line commentary strictly from ball data with safe fallback", async () => {
    const store = new InMemoryMatchStore();
    const sim = new BallSimulatorService(store);
    await sim.ensureDemoMatch("BLITZ_2");
    const { balls } = await sim.stepMatch("demo", { event: { runsOffBat: 6 } });
    const ball = balls[0];

    const res = await generateBallCommentary(ball);
    expect(res.source).toBe("fallback");
    expect(res.commentary).not.toContain("\n");
    expect(res.commentary).toContain("SIX");
    expect(res.commentary).toContain(ball.batter);
  });

  it("answers top scorer from stored balls and refuses out-of-scope questions", async () => {
    const store = new InMemoryMatchStore();
    const summaryStore = new InMemorySummaryStore() as InningsSummaryStore;
    const sim = new BallSimulatorService(store);
    await sim.ensureDemoMatch("BLITZ_2");

    await sim.stepMatch("demo", { event: { runsOffBat: 6 } });
    await sim.stepMatch("demo", { event: { runsOffBat: 4 } });

    const offlineLlm: LlmClient = { isConfigured: () => false, generate: async () => null };
    const app = createApp({ matchStore: store, summaryStore, llm: offlineLlm, simulator: sim });

    const topRes = await request(app)
      .post("/api/matches/demo/ask")
      .send({ question: "Who is the top scorer?" });
    expect(topRes.status).toBe(200);
    expect(topRes.body.answer).toContain("Rohit Sharma");
    expect(topRes.body.answer).toContain("10 runs");
    expect(topRes.body.cached).toBe(false);

    // Identical question at same seq hits cache immediately
    const cachedRes = await request(app)
      .post("/api/matches/demo/ask")
      .send({ question: "Who is the top scorer?" });
    expect(cachedRes.status).toBe(200);
    expect(cachedRes.body.cached).toBe(true);

    // New ball invalidates cache cleanly
    await sim.stepMatch("demo", { event: { runsOffBat: 2 } });
    const freshRes = await request(app)
      .post("/api/matches/demo/ask")
      .send({ question: "Who is the top scorer?" });
    expect(freshRes.status).toBe(200);
    expect(freshRes.body.cached).toBe(false);
    expect(freshRes.body.answer).toContain("12 runs");

    const weatherRes = await request(app)
      .post("/api/matches/demo/ask")
      .send({ question: "What is the weather forecast tomorrow?" });
    expect(weatherRes.status).toBe(200);
    expect(weatherRes.body.answer.toLowerCase()).toContain("don't have enough data");
  });

  it("rejects hallucinated numbers from the LLM and falls back to verified facts", async () => {
    const store = new InMemoryMatchStore();
    const sim = new BallSimulatorService(store);
    await sim.ensureDemoMatch("BLITZ_2");
    await sim.stepMatch("demo", { event: { runsOffBat: 4 } });

    const match = (await store.getMatchById("demo"))!;
    const balls = await store.getCycleBalls("demo", match.cycleNumber);
    const facts = buildGroundedFacts(match, balls);

    expect(verifyNumbersGrounded("India are 4/0 in 0.1 overs.", facts)).toBe(true);
    expect(verifyNumbersGrounded("Rohit Sharma scored 97 runs today!", facts)).toBe(false);

    const lyingLlm: LlmClient = {
      isConfigured: () => true,
      generate: async () => ({
        text: "Rohit Sharma is the top scorer with 97 runs!",
        provider: "gemini",
      }),
    };

    const result = await askTheMatch("Who is the top scorer?", match, balls, lyingLlm);
    expect(result.source).toBe("guard_refusal");
    expect(result.answer).toContain("4 runs");
    expect(result.answer).not.toContain("97");
  });

  it("produces an innings summary with exactly 3 grounded highlights", async () => {
    const store = new InMemoryMatchStore();
    const sim = new BallSimulatorService(store);
    await sim.ensureDemoMatch("SUPER_OVER");

    // Finish 1st innings
    await sim.simulateOver("demo", "batting_paradise");
    const match = (await store.getMatchById("demo"))!;

    const summary = await generateInningsSummary(match, 1);
    expect(summary).not.toBeNull();
    expect(summary!.highlights).toHaveLength(3);
    expect(summary!.summary).toContain(match.state.innings[1].battingTeam);
  });
});
