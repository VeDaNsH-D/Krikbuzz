import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import bcrypt from "bcryptjs";
import request from "supertest";
import { WebSocket } from "ws";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import type { InningsSummaryRecord, InningsSummaryStore } from "./ai/summaryStore.js";
import { DuplicateEmailError, type UserRecord, type UserRole, type UserStore } from "./auth/types.js";
import type { ChatMessageRecord, ChatStore } from "./chat/store.js";
import { type RunsBucket, scorePrediction } from "./predictions/scoring.js";
import {
  DuplicatePredictionError,
  type LeaderboardEntry,
  type PredictionRecord,
  type PredictionStore,
} from "./predictions/store.js";
import { MatchWebSocketHub } from "./realtime/wsHub.js";
import { BallSimulatorService } from "./simulator/service.js";
import { InMemoryMatchStore } from "./testing/inMemoryMatchStore.js";

class MemUserStore implements UserStore {
  rows: UserRecord[] = [];
  async findByEmail(email: string) {
    return this.rows.find((u) => u.email === email.trim().toLowerCase()) ?? null;
  }
  async findById(id: string) {
    return this.rows.find((u) => u.id === id) ?? null;
  }
  async create(input: { email: string; passwordHash: string; name: string; role: UserRole }) {
    const norm = input.email.trim().toLowerCase();
    if (this.rows.some((u) => u.email === norm)) throw new DuplicateEmailError();
    const rec: UserRecord = { id: crypto.randomUUID(), email: norm, ...input, createdAt: new Date().toISOString() };
    this.rows.push(rec);
    return rec;
  }
}

class MemPredictionStore implements PredictionStore {
  rows: PredictionRecord[] = [];
  constructor(private users: MemUserStore) {}
  async create(input: {
    matchId: string;
    cycleNumber: number;
    userId: string;
    innings: 1 | 2;
    overNumber: number;
    bucket: RunsBucket;
  }) {
    const dup = this.rows.find(
      (r) =>
        r.matchId === input.matchId &&
        r.cycleNumber === input.cycleNumber &&
        r.userId === input.userId &&
        r.innings === input.innings &&
        r.overNumber === input.overNumber
    );
    if (dup) throw new DuplicatePredictionError();
    const rec: PredictionRecord = {
      id: crypto.randomUUID(),
      ...input,
      actualRuns: null,
      actualBucket: null,
      pointsAwarded: null,
      settledAt: null,
      createdAt: new Date().toISOString(),
    };
    this.rows.push(rec);
    return rec;
  }
  async listByUser(matchId: string, cycleNumber: number, userId: string) {
    return this.rows.filter((r) => r.matchId === matchId && r.cycleNumber === cycleNumber && r.userId === userId);
  }
  async settleOver(input: { matchId: string; cycleNumber: number; innings: 1 | 2; overNumber: number; actualRuns: number }) {
    const settled: PredictionRecord[] = [];
    for (const r of this.rows) {
      if (r.matchId === input.matchId && r.cycleNumber === input.cycleNumber && r.innings === input.innings && r.overNumber === input.overNumber && !r.settledAt) {
        const res = scorePrediction(r.bucket, input.actualRuns);
        r.actualRuns = input.actualRuns;
        r.actualBucket = res.actualBucket;
        r.pointsAwarded = res.points;
        r.settledAt = new Date().toISOString();
        settled.push(r);
      }
    }
    return settled;
  }
  async getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
    const map = new Map<string, LeaderboardEntry>();
    for (const r of this.rows) {
      if (r.matchId !== matchId) continue;
      const userName = this.users.rows.find((u) => u.id === r.userId)?.name ?? "Fan";
      const e = map.get(r.userId) ?? {
        rank: 0,
        userId: r.userId,
        userName,
        points: 0,
        exactHits: 0,
        adjacentHits: 0,
        totalPredictions: 0,
        settledPredictions: 0,
      };
      e.totalPredictions += 1;
      if (r.settledAt) {
        e.settledPredictions += 1;
        e.points += r.pointsAwarded ?? 0;
        if (r.pointsAwarded === 10) e.exactHits += 1;
        if (r.pointsAwarded === 3) e.adjacentHits += 1;
      }
      map.set(r.userId, e);
    }
    return Array.from(map.values())
      .sort((a, b) => b.points - a.points)
      .map((e, i) => ({ ...e, rank: i + 1 }));
  }
}

class MemChatStore implements ChatStore {
  rows: ChatMessageRecord[] = [];
  async create(input: { matchId: string; userId: string; userName: string; userRole: UserRole; text: string }) {
    const rec: ChatMessageRecord = { id: crypto.randomUUID(), ...input, createdAt: new Date().toISOString() };
    this.rows.push(rec);
    return rec;
  }
  async listRecent(matchId: string) {
    return this.rows.filter((r) => r.matchId === matchId);
  }
}

class MemSummaryStore implements InningsSummaryStore {
  rows: InningsSummaryRecord[] = [];
  async upsert(input: Omit<InningsSummaryRecord, "id" | "createdAt">) {
    const rec: InningsSummaryRecord = { id: crypto.randomUUID(), ...input, createdAt: new Date().toISOString() };
    this.rows.push(rec);
    return rec;
  }
  async listByMatch(matchId: string) {
    return this.rows.filter((r) => r.matchId === matchId);
  }
}

describe("full required API & WS contract", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      await cleanups.pop()!();
    }
  });

  it("satisfies every required endpoint, role check, and WS replay contract", async () => {
    const userStore = new MemUserStore();
    await userStore.create({
      email: "admin@krikbuzz.live",
      passwordHash: await bcrypt.hash("adminpass", 10),
      name: "Admin",
      role: "admin",
    });

    const matchStore = new InMemoryMatchStore();
    const predictionStore = new MemPredictionStore(userStore);
    const chatStore = new MemChatStore();
    const summaryStore = new MemSummaryStore();
    const simulator = new BallSimulatorService(matchStore);
    await simulator.ensureDemoMatch("BLITZ_2");

    let wsHub!: MatchWebSocketHub;
    const offlineLlm = { isConfigured: () => false, generate: async () => null };
    const app = createApp({
      userStore,
      matchStore,
      predictionStore,
      chatStore,
      summaryStore,
      llm: offlineLlm,
      simulator,
      onChatMessage: (matchId, msg) => wsHub.publishChat(matchId, msg),
    });

    const server = http.createServer(app);
    wsHub = new MatchWebSocketHub(server, matchStore);
    simulator.setHooks({
      onBallRecorded: (ball) => wsHub.publishBall(ball),
      onOverCompleted: async ({ matchId, cycleNumber, innings, overNumber, overRuns }) => {
        await predictionStore.settleOver({ matchId, cycleNumber, innings, overNumber, actualRuns: overRuns });
      },
    });

    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const port = (server.address() as AddressInfo).port;
    cleanups.push(async () => {
      await wsHub.close();
      await new Promise<void>((r) => server.close(() => r()));
    });

    // 1. Health
    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: "ok" });

    // 2. Signup fan & login admin
    const signup = await request(app).post("/api/auth/signup").send({
      email: "fan@example.com",
      password: "password123",
      name: "Test Fan",
    });
    expect(signup.status).toBe(201);
    const fanToken = signup.body.token as string;
    expect(signup.body.user.role).toBe("fan");

    const loginAdmin = await request(app).post("/api/auth/login").send({
      email: "admin@krikbuzz.live",
      password: "adminpass",
    });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.token as string;

    // 3. Matches & balls
    const matches = await request(app).get("/api/matches");
    expect(matches.status).toBe(200);
    expect(matches.body.matches[0].id).toBe("demo");

    // 4. Prediction before over 1 starts
    const pred = await request(app)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: "11+" });
    expect(pred.status).toBe(201);

    // 5. Simulate endpoint is admin-only
    const fanSim = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({});
    expect(fanSim.status).toBe(403);

    // 6. Connect WS and receive simulated balls
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0`);
    cleanups.push(async () => ws.close());
    await new Promise<void>((res, rej) => {
      ws.once("open", () => res());
      ws.once("error", rej);
    });

    const seqs: number[] = [];
    const done = new Promise<void>((resolve) => {
      ws.on("message", (raw) => {
        const msg = JSON.parse(raw.toString()) as { type?: string; seq?: number };
        if (msg.type === "ball" && typeof msg.seq === "number") {
          seqs.push(msg.seq);
          if (seqs.length === 6) resolve();
        }
      });
    });

    // Simulate 6 legal scoring balls (total 12 runs -> bucket 11+ -> 10 pts)
    for (const runs of [2, 4, 0, 2, 4, 0]) {
      const simRes = await request(app)
        .post("/api/matches/demo/simulate")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ action: "ball", event: { runsOffBat: runs } });
      expect(simRes.status).toBe(200);
    }
    await done;
    expect(seqs).toEqual([1, 2, 3, 4, 5, 6]);

    // Replay endpoint since=4 returns 5 and 6
    const ballsRes = await request(app).get("/api/matches/demo/balls?since=4");
    expect(ballsRes.status).toBe(200);
    expect(ballsRes.body.balls.map((b: { seq: number }) => b.seq)).toEqual([5, 6]);

    // Leaderboard awards exact 10 points
    const lb = await request(app).get("/api/matches/demo/leaderboard");
    expect(lb.status).toBe(200);
    expect(lb.body.leaderboard[0].points).toBe(10);

    // 7. Chat (clean 201 + abusive 422)
    const chatOk = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "What an over!" });
    expect(chatOk.status).toBe(201);

    const chatBad = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "shut up you asshole" });
    expect(chatBad.status).toBe(422);

    // 8. Ask the match (grounded + refusal)
    const askTop = await request(app)
      .post("/api/matches/demo/ask")
      .send({ question: "who is the top scorer?" });
    expect(askTop.status).toBe(200);
    expect(askTop.body.answer).toContain("12 runs");

    const askOos = await request(app)
      .post("/api/matches/demo/ask")
      .send({ question: "What is the stadium ticket price?" });
    expect(askOos.status).toBe(200);
    expect(askOos.body.answer.toLowerCase()).toContain("don't have enough data");
  });
});
