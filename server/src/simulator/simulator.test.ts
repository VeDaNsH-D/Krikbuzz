import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { signAuthToken } from "../auth/jwt.js";
import { InMemoryMatchStore } from "../testing/inMemoryMatchStore.js";
import { generateRandomDelivery } from "./generator.js";
import { BallSimulatorService } from "./service.js";

describe("ball simulator and admin routes", () => {
  it("generates valid deliveries across all pitch modes", () => {
    const modes = [
      "balanced",
      "batting_paradise",
      "bowling_minefield",
      "thriller",
    ] as const;

    for (const mode of modes) {
      for (let i = 0; i < 40; i++) {
        const d = generateRandomDelivery(mode);
        expect(d.runsOffBat === undefined || d.runsOffBat >= 0).toBe(true);
      }
    }
  });

  it("enforces admin-only access on POST /api/matches/:id/simulate", async () => {
    const matchStore = new InMemoryMatchStore();
    const simulator = new BallSimulatorService(matchStore);
    await simulator.ensureDemoMatch("BLITZ_2");

    const app = createApp({ matchStore, simulator });

    const fanToken = signAuthToken({
      sub: "fan-1",
      email: "fan@krikbuzz.live",
      name: "Fan",
      role: "fan",
    });
    const adminToken = signAuthToken({
      sub: "admin-1",
      email: "admin@krikbuzz.live",
      name: "Admin",
      role: "admin",
    });

    const unauth = await request(app).post("/api/matches/demo/simulate").send({});
    expect(unauth.status).toBe(401);

    const fanAttempt = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({});
    expect(fanAttempt.status).toBe(403);

    const adminAttempt = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "ball", event: { runsOffBat: 6 } });

    expect(adminAttempt.status).toBe(200);
    expect(adminAttempt.body.ball.seq).toBe(1);
    expect(adminAttempt.body.ball.runsOffBat).toBe(6);
    expect(adminAttempt.body.match.scorecard.runs).toBe(6);
  });

  it("loops demo match forever while keeping seq strictly increasing", async () => {
    const matchStore = new InMemoryMatchStore();
    const simulator = new BallSimulatorService(matchStore);
    await simulator.ensureDemoMatch("SUPER_OVER");

    const seqs: number[] = [];
    let sawReset = false;

    // Step through an entire Super Over (2 innings, ~12 balls) plus rollover
    for (let i = 0; i < 20; i++) {
      const res = await simulator.stepMatch("demo", {
        event: { runsOffBat: 4 },
        allowAutoLoop: true,
      });
      if (res.resetOccurred) sawReset = true;
      for (const b of res.balls) seqs.push(b.seq);
      if (sawReset) break;
    }

    expect(sawReset).toBe(true);
    // Every seq must strictly increase across the loop reset
    for (let i = 1; i < seqs.length; i++) {
      expect(seqs[i]).toBeGreaterThan(seqs[i - 1]);
    }
    const after = await matchStore.getMatchById("demo");
    expect(after?.cycleNumber).toBe(2);
  });

  it("lets admins create custom matches in any format and simulate an over", async () => {
    const matchStore = new InMemoryMatchStore();
    const simulator = new BallSimulatorService(matchStore);
    const app = createApp({ matchStore, simulator });

    const adminToken = signAuthToken({
      sub: "admin-1",
      email: "admin@krikbuzz.live",
      name: "Admin",
      role: "admin",
    });

    const createRes = await request(app)
      .post("/api/matches")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        id: "ipl-night",
        format: "MINI_5",
        teamA: "MI",
        teamB: "CSK",
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.match.oversPerInnings).toBe(5);

    const overRes = await request(app)
      .post("/api/matches/ipl-night/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "over", mode: "batting_paradise" });
    expect(overRes.status).toBe(200);
    expect(overRes.body.balls.length).toBeGreaterThanOrEqual(6);
    expect(overRes.body.match.scorecard.overs).toBe("1.0");
  });
});
