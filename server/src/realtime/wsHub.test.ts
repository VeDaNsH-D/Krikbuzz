import http from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";
import { afterEach, describe, expect, it } from "vitest";
import { createInitialMatchState } from "../cricket/engine.js";
import { BallSimulatorService } from "../simulator/service.js";
import { InMemoryMatchStore } from "../testing/inMemoryMatchStore.js";
import { MatchWebSocketHub } from "./wsHub.js";

function waitForBallSeqs(
  ws: WebSocket,
  count: number,
  timeoutMs = 2000
): Promise<Array<{ seq: number; receivedAt: number }>> {
  return new Promise((resolve, reject) => {
    const received: Array<{ seq: number; receivedAt: number }> = [];
    const timer = setTimeout(() => {
      reject(new Error(`Timed out after ${timeoutMs}ms waiting for ${count} balls (got ${received.length})`));
    }, timeoutMs);

    ws.on("message", (raw) => {
      const msg = JSON.parse(raw.toString()) as { type?: string; seq?: number };
      if (msg.type === "ball" && typeof msg.seq === "number") {
        received.push({ seq: msg.seq, receivedAt: Date.now() });
        if (received.length >= count) {
          clearTimeout(timer);
          resolve(received);
        }
      }
    });
    ws.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function waitForOpen(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) {
      resolve();
      return;
    }
    ws.once("open", () => resolve());
    ws.once("error", reject);
  });
}

describe("MatchWebSocketHub", () => {
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  async function startServer(store: InMemoryMatchStore) {
    const server = http.createServer();
    const hub = new MatchWebSocketHub(server, store);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `ws://127.0.0.1:${port}/ws`;

    cleanups.push(async () => {
      await hub.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    });

    return { hub, baseUrl };
  }

  it("fans out every ball to 50 concurrent clients well within 1 second", async () => {
    const store = new InMemoryMatchStore();
    const sim = new BallSimulatorService(store);
    await sim.ensureDemoMatch("BLITZ_2");
    const { hub, baseUrl } = await startServer(store);
    sim.setHooks({ onBallRecorded: (ball) => hub.publishBall(ball) });

    const sockets = Array.from({ length: 50 }, () => new WebSocket(`${baseUrl}?matchId=demo&since=0`));
    cleanups.push(async () => {
      sockets.forEach((s) => s.close());
    });

    await Promise.all(sockets.map(waitForOpen));
    expect(hub.getConnectionCount("demo")).toBe(50);

    const waiters = sockets.map((s) => waitForBallSeqs(s, 1, 1000));
    const sentAt = Date.now();
    await sim.stepMatch("demo", { event: { runsOffBat: 6 } });

    const results = await Promise.all(waiters);
    for (const r of results) {
      expect(r[0].seq).toBe(1);
      expect(r[0].receivedAt - sentAt).toBeLessThan(1000);
    }
  });

  it("replays missed balls in order before streaming live balls", async () => {
    const store = new InMemoryMatchStore();
    const sim = new BallSimulatorService(store);
    await sim.ensureDemoMatch("BLITZ_2");
    const { hub, baseUrl } = await startServer(store);
    sim.setHooks({ onBallRecorded: (ball) => hub.publishBall(ball) });

    // Play 5 balls before client reconnects
    for (const runs of [1, 2, 4, 0, 6]) {
      await sim.stepMatch("demo", { event: { runsOffBat: runs } });
    }

    const ws = new WebSocket(`${baseUrl}?matchId=demo&since=2`);
    cleanups.push(async () => ws.close());
    const ballPromise = waitForBallSeqs(ws, 4, 2000);

    await waitForOpen(ws);
    // Emit live ball #6 shortly after connect
    setTimeout(() => {
      void sim.stepMatch("demo", { event: { runsOffBat: 1 } });
    }, 50);

    const received = await ballPromise;
    expect(received.map((x) => x.seq)).toEqual([3, 4, 5, 6]);
  });

  it("buffers and dedupes live balls that arrive mid-replay", async () => {
    const store = new InMemoryMatchStore();
    const state = createInitialMatchState({ format: "BLITZ_2", teamA: "India", teamB: "Australia" });
    await store.createMatch({
      id: "demo",
      title: "Demo",
      format: "BLITZ_2",
      oversPerInnings: 2,
      teamA: "India",
      teamB: "Australia",
      teamAShort: "IND",
      teamBShort: "AUS",
      venue: "Wankhede",
      isDemo: true,
      state,
    });

    const sim = new BallSimulatorService(store);
    await sim.stepMatch("demo", { event: { runsOffBat: 1 } }); // seq 1
    await sim.stepMatch("demo", { event: { runsOffBat: 2 } }); // seq 2

    // Delay getBallsSince so live ball #3 lands while replay query is still in flight
    const originalGetBallsSince = store.getBallsSince.bind(store);
    let releaseReplay!: () => void;
    const replayGate = new Promise<void>((resolve) => {
      releaseReplay = resolve;
    });

    store.getBallsSince = async (matchId, sinceSeq, limit) => {
      await replayGate;
      return originalGetBallsSince(matchId, sinceSeq, limit);
    };

    const { hub, baseUrl } = await startServer(store);
    sim.setHooks({ onBallRecorded: (ball) => hub.publishBall(ball) });

    const ws = new WebSocket(`${baseUrl}?matchId=demo&since=0`);
    cleanups.push(async () => ws.close());
    const ballPromise = waitForBallSeqs(ws, 3, 2000);

    await waitForOpen(ws);
    // Allow handler to subscribe & pause at getBallsSince
    await new Promise((r) => setTimeout(r, 30));

    // Fire ball #3 WHILE replay is paused
    await sim.stepMatch("demo", { event: { runsOffBat: 4 } });
    // Now release the DB query (which now sees balls 1, 2, 3 too!)
    releaseReplay();

    const received = await ballPromise;
    expect(received.map((x) => x.seq)).toEqual([1, 2, 3]);
  });
});
