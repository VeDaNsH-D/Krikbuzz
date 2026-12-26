import http from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";
import { afterEach, describe, expect, it } from "vitest";
import { BallSimulatorService } from "../simulator/service.js";
import { InMemoryMatchStore } from "../testing/inMemoryMatchStore.js";
import { InMemoryEventBus } from "./pubsub.js";
import { MatchWebSocketHub } from "./wsHub.js";

describe("multi-instance pub/sub fan-out (G1)", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      await cleanups.pop()!();
    }
  });

  it("delivers balls published on instance A to WS clients connected on instance B", async () => {
    const sharedBus = new InMemoryEventBus();
    const store = new InMemoryMatchStore();
    const sim = new BallSimulatorService(store);
    await sim.ensureDemoMatch("BLITZ_2");

    const serverA = http.createServer();
    const serverB = http.createServer();
    const hubA = new MatchWebSocketHub(serverA, store, { bus: sharedBus, instanceId: "api-1" });
    const hubB = new MatchWebSocketHub(serverB, store, { bus: sharedBus, instanceId: "api-2" });

    await Promise.all([
      new Promise<void>((r) => serverA.listen(0, "127.0.0.1", r)),
      new Promise<void>((r) => serverB.listen(0, "127.0.0.1", r)),
    ]);

    const portB = (serverB.address() as AddressInfo).port;
    const clientOnB = new WebSocket(`ws://127.0.0.1:${portB}/ws?matchId=demo&since=0`);

    cleanups.push(async () => {
      clientOnB.close();
      await hubA.close();
      await hubB.close();
      await new Promise<void>((r) => serverA.close(() => r()));
      await new Promise<void>((r) => serverB.close(() => r()));
    });

    await new Promise<void>((resolve, reject) => {
      clientOnB.once("open", () => resolve());
      clientOnB.once("error", reject);
    });

    const receivedBall = new Promise<{ seq: number; type: string }>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Timed out waiting for cross-instance ball")), 1000);
      clientOnB.on("message", (raw) => {
        const msg = JSON.parse(raw.toString()) as { type?: string; seq?: number };
        if (msg.type === "ball" && typeof msg.seq === "number") {
          clearTimeout(t);
          resolve({ type: msg.type, seq: msg.seq });
        }
      });
    });

    // Simulator runs ONLY on instance A
    sim.setHooks({ onBallRecorded: (ball) => hubA.publishBall(ball) });
    await sim.stepMatch("demo", { event: { runsOffBat: 4 } });

    const ball = await receivedBall;
    expect(ball).toEqual({ type: "ball", seq: 1 });
  });
});
