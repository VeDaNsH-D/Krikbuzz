import crypto from "node:crypto";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { signAuthToken } from "../auth/jwt.js";
import { BallSimulatorService } from "../simulator/service.js";
import { InMemoryMatchStore } from "../testing/inMemoryMatchStore.js";
import { type RunsBucket, runsToBucket, scorePrediction } from "./scoring.js";
import {
  DuplicatePredictionError,
  type LeaderboardEntry,
  type PredictionRecord,
  type PredictionStore,
} from "./store.js";

class InMemoryPredictionStore implements PredictionStore {
  private rows: PredictionRecord[] = [];
  private names = new Map<string, string>();

  setName(userId: string, name: string) {
    this.names.set(userId, name);
  }

  async create(input: {
    matchId: string;
    cycleNumber: number;
    userId: string;
    innings: 1 | 2;
    overNumber: number;
    bucket: RunsBucket;
  }): Promise<PredictionRecord> {
    const dup = this.rows.find(
      (r) =>
        r.matchId === input.matchId &&
        r.cycleNumber === input.cycleNumber &&
        r.userId === input.userId &&
        r.innings === input.innings &&
        r.overNumber === input.overNumber
    );
    if (dup) throw new DuplicatePredictionError();

    const record: PredictionRecord = {
      id: crypto.randomUUID(),
      matchId: input.matchId,
      cycleNumber: input.cycleNumber,
      userId: input.userId,
      innings: input.innings,
      overNumber: input.overNumber,
      bucket: input.bucket,
      actualRuns: null,
      actualBucket: null,
      pointsAwarded: null,
      settledAt: null,
      createdAt: new Date().toISOString(),
    };
    this.rows.push(record);
    return record;
  }

  async listByUser(matchId: string, cycleNumber: number, userId: string): Promise<PredictionRecord[]> {
    return this.rows.filter(
      (r) => r.matchId === matchId && r.cycleNumber === cycleNumber && r.userId === userId
    );
  }

  async settleOver(input: {
    matchId: string;
    cycleNumber: number;
    innings: 1 | 2;
    overNumber: number;
    actualRuns: number;
  }): Promise<PredictionRecord[]> {
    const settled: PredictionRecord[] = [];
    for (const r of this.rows) {
      if (
        r.matchId === input.matchId &&
        r.cycleNumber === input.cycleNumber &&
        r.innings === input.innings &&
        r.overNumber === input.overNumber &&
        r.settledAt === null
      ) {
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
      const entry = map.get(r.userId) ?? {
        rank: 0,
        userId: r.userId,
        userName: this.names.get(r.userId) ?? r.userId,
        points: 0,
        exactHits: 0,
        adjacentHits: 0,
        totalPredictions: 0,
        settledPredictions: 0,
      };
      entry.totalPredictions += 1;
      if (r.settledAt !== null) {
        entry.settledPredictions += 1;
        entry.points += r.pointsAwarded ?? 0;
        if (r.pointsAwarded === 10) entry.exactHits += 1;
        if (r.pointsAwarded === 3) entry.adjacentHits += 1;
      }
      map.set(r.userId, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => b.points - a.points || b.exactHits - a.exactHits)
      .map((e, i) => ({ ...e, rank: i + 1 }));
  }
}

describe("predictions and leaderboard", () => {
  it("scores exact (10), adjacent (3), and distant (0) buckets correctly", () => {
    expect(runsToBucket(0)).toBe("0-5");
    expect(runsToBucket(5)).toBe("0-5");
    expect(runsToBucket(6)).toBe("6-10");
    expect(runsToBucket(10)).toBe("6-10");
    expect(runsToBucket(11)).toBe("11+");

    expect(scorePrediction("6-10", 8)).toEqual({ actualBucket: "6-10", points: 10 });
    expect(scorePrediction("0-5", 7)).toEqual({ actualBucket: "6-10", points: 3 });
    expect(scorePrediction("11+", 9)).toEqual({ actualBucket: "6-10", points: 3 });
    expect(scorePrediction("0-5", 14)).toEqual({ actualBucket: "11+", points: 0 });
  });

  it("prevents duplicate predictions and locks overs once started (including wide ball 1)", async () => {
    const matchStore = new InMemoryMatchStore();
    const predictionStore = new InMemoryPredictionStore();
    const sim = new BallSimulatorService(matchStore);
    await sim.ensureDemoMatch("BLITZ_2");

    const app = createApp({ matchStore, predictionStore, simulator: sim });

    predictionStore.setName("u1", "Aarav");
    predictionStore.setName("u2", "Diya");
    const t1 = signAuthToken({ sub: "u1", email: "a@t.com", name: "Aarav", role: "fan" });
    const t2 = signAuthToken({ sub: "u2", email: "d@t.com", name: "Diya", role: "fan" });

    // Before over 1 starts, predictions are open
    const ok1 = await request(app)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${t1}`)
      .send({ innings: 1, over: 1, bucket: "6-10" });
    expect(ok1.status).toBe(201);

    // Double prediction rejected with 409
    const dup = await request(app)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${t1}`)
      .send({ innings: 1, over: 1, bucket: "0-5" });
    expect(dup.status).toBe(409);

    // Wide on very first ball locks over 1 immediately
    await sim.stepMatch("demo", { event: { extraType: "wide", extraRuns: 1 } });
    const locked = await request(app)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${t2}`)
      .send({ innings: 1, over: 1, bucket: "6-10" });
    expect(locked.status).toBe(409);

    // Over 2 is still open for both fans
    const ok2 = await request(app)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${t2}`)
      .send({ innings: 1, over: 2, bucket: "11+" });
    expect(ok2.status).toBe(201);
  });

  it("settles predictions on over completion and ranks the leaderboard", async () => {
    const matchStore = new InMemoryMatchStore();
    const predictionStore = new InMemoryPredictionStore();
    const sim = new BallSimulatorService(matchStore);
    await sim.ensureDemoMatch("BLITZ_2");

    sim.setHooks({
      onOverCompleted: async ({ matchId, cycleNumber, innings, overNumber, overRuns }) => {
        await predictionStore.settleOver({
          matchId,
          cycleNumber,
          innings,
          overNumber,
          actualRuns: overRuns,
        });
      },
    });

    predictionStore.setName("u1", "Exact Winner");
    predictionStore.setName("u2", "Adjacent Runner");
    predictionStore.setName("u3", "Far Miss");

    await predictionStore.create({
      matchId: "demo",
      cycleNumber: 1,
      userId: "u1",
      innings: 1,
      overNumber: 1,
      bucket: "6-10",
    });
    await predictionStore.create({
      matchId: "demo",
      cycleNumber: 1,
      userId: "u2",
      innings: 1,
      overNumber: 1,
      bucket: "0-5",
    });
    await predictionStore.create({
      matchId: "demo",
      cycleNumber: 1,
      userId: "u3",
      innings: 1,
      overNumber: 1,
      bucket: "11+",
    });

    // Play 6 balls scoring 7 runs total (bucket 6-10)
    for (const r of [1, 1, 2, 0, 2, 1]) {
      await sim.stepMatch("demo", { event: { runsOffBat: r } });
    }

    const app = createApp({ matchStore, predictionStore, simulator: sim });
    const lbRes = await request(app).get("/api/matches/demo/leaderboard");
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard.map((e: LeaderboardEntry) => [e.userId, e.points])).toEqual([
      ["u1", 10],
      ["u2", 3],
      ["u3", 3],
    ]);
  });
});
