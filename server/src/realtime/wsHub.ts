import type http from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { buildScoreSnapshot } from "../cricket/engine.js";
import type { MatchStore } from "../cricket/matchStore.js";
import type { BallRecord, MatchRecord } from "../cricket/types.js";
import { InMemoryEventBus, type RealtimeEventBus } from "./pubsub.js";

export type RealtimeMessage =
  | {
      type: "ball";
      matchId: string;
      seq: number;
      cycleNumber: number;
      ball: BallRecord;
      scorecard: BallRecord["scoreSnapshot"];
      ts: number;
    }
  | {
      type: "commentary";
      matchId: string;
      seq: number;
      commentary: string;
      ts: number;
    }
  | {
      type: "chat";
      matchId: string;
      message: unknown;
      ts: number;
    }
  | {
      type: "leaderboard";
      matchId: string;
      leaderboard: unknown[];
      ts: number;
    }
  | {
      type: "innings_summary";
      matchId: string;
      summary: unknown;
      ts: number;
    }
  | {
      type: "match_reset";
      matchId: string;
      cycleNumber: number;
      scorecard: BallRecord["scoreSnapshot"];
      lastSeq: number;
      ts: number;
    }
  | {
      type: "reaction";
      matchId: string;
      emoji: string;
      ts: number;
    }
  | {
      type: "connected";
      matchId: string;
      since: number;
      instanceId: string;
      ts: number;
    }
  | {
      type: "replay_complete";
      matchId: string;
      replayedCount: number;
      lastSeq: number;
      ts: number;
    }
  | {
      type: "pong";
      ts: number;
    };

interface ClientEntry {
  ws: WebSocket;
  matchId: string;
  replaying: boolean;
  buffer: RealtimeMessage[];
  highestSentSeq: number;
  isAlive: boolean;
}

export function formatBallMessage(ball: BallRecord): RealtimeMessage {
  return {
    type: "ball",
    matchId: ball.matchId,
    seq: ball.seq,
    cycleNumber: ball.cycleNumber,
    ball,
    scorecard: ball.scoreSnapshot,
    ts: Date.now(),
  };
}

export function matchChannel(matchId: string): string {
  return `krikbuzz:match:${matchId}`;
}

export class MatchWebSocketHub {
  private wss: WebSocketServer;
  private rooms = new Map<string, Set<ClientEntry>>();
  private channelUnsubscribers = new Map<string, () => Promise<void>>();
  private heartbeatTimer: NodeJS.Timeout;
  private bus: RealtimeEventBus;
  private instanceId: string;

  constructor(
    server: http.Server,
    private matchStore: MatchStore,
    options: { bus?: RealtimeEventBus; instanceId?: string; path?: string } = {}
  ) {
    this.bus = options.bus ?? new InMemoryEventBus();
    this.instanceId = options.instanceId ?? "api-1";

    this.wss = new WebSocketServer({
      server,
      path: options.path ?? "/ws",
    });

    this.wss.on("connection", (ws, req) => {
      void this.handleConnection(ws, req);
    });

    // Periodically clean up zombie mobile connections
    this.heartbeatTimer = setInterval(() => {
      for (const room of this.rooms.values()) {
        for (const entry of room) {
          if (!entry.isAlive) {
            entry.ws.terminate();
            this.removeClient(entry);
            continue;
          }
          entry.isAlive = false;
          if (entry.ws.readyState === WebSocket.OPEN) {
            entry.ws.ping();
          }
        }
      }
    }, 25_000);
  }

  getConnectionCount(matchId?: string): number {
    if (matchId) {
      return this.rooms.get(matchId)?.size ?? 0;
    }
    let total = 0;
    for (const room of this.rooms.values()) {
      total += room.size;
    }
    return total;
  }

  getBusKind(): "memory" | "redis" {
    return this.bus.kind;
  }

  private async ensureSubscribed(matchId: string): Promise<void> {
    if (this.channelUnsubscribers.has(matchId)) return;
    const channel = matchChannel(matchId);
    const unsub = await this.bus.subscribe(channel, (rawPayload) => {
      this.fanOutLocal(matchId, rawPayload);
    });
    this.channelUnsubscribers.set(matchId, unsub);
  }

  private fanOutLocal(matchId: string, rawPayload: string): void {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;

    let parsed: RealtimeMessage | null = null;
    try {
      parsed = JSON.parse(rawPayload) as RealtimeMessage;
    } catch {
      return;
    }

    for (const entry of room) {
      if (entry.ws.readyState !== WebSocket.OPEN) continue;

      if (entry.replaying) {
        entry.buffer.push(parsed);
        continue;
      }

      if (parsed.type === "ball") {
        if (parsed.seq <= entry.highestSentSeq) continue;
        entry.highestSentSeq = parsed.seq;
      }
      entry.ws.send(rawPayload);
    }
  }

  private removeClient(entry: ClientEntry): void {
    const room = this.rooms.get(entry.matchId);
    if (!room) return;
    room.delete(entry);
    if (room.size === 0) {
      this.rooms.delete(entry.matchId);
      const unsub = this.channelUnsubscribers.get(entry.matchId);
      if (unsub) {
        this.channelUnsubscribers.delete(entry.matchId);
        void unsub();
      }
    }
  }

  private sendJson(ws: WebSocket, msg: RealtimeMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  private async handleConnection(
    ws: WebSocket,
    req: http.IncomingMessage
  ): Promise<void> {
    const url = new URL(req.url ?? "/ws", "http://localhost");
    const matchId = (url.searchParams.get("matchId") ?? "").trim();
    const rawSince = url.searchParams.get("since");

    if (!matchId) {
      ws.close(1008, "matchId query parameter is required");
      return;
    }

    let since = 0;
    if (rawSince !== null && rawSince !== "") {
      const parsedSince = Number(rawSince);
      if (!Number.isInteger(parsedSince) || parsedSince < 0) {
        ws.close(1008, "since must be a non-negative integer");
        return;
      }
      since = parsedSince;
    }

    const entry: ClientEntry = {
      ws,
      matchId,
      replaying: true,
      buffer: [],
      highestSentSeq: since,
      isAlive: true,
    };

    // Register client & bus subscription BEFORE querying DB so no live ball is missed mid-replay
    await this.ensureSubscribed(matchId);
    let room = this.rooms.get(matchId);
    if (!room) {
      room = new Set();
      this.rooms.set(matchId, room);
    }
    room.add(entry);

    ws.on("pong", () => {
      entry.isAlive = true;
    });

    ws.on("message", (data) => {
      try {
        const msg = JSON.parse(data.toString()) as { type?: string };
        if (msg.type === "ping") {
          this.sendJson(ws, { type: "pong", ts: Date.now() });
        }
      } catch {
        // Ignore malformed client messages
      }
    });

    ws.on("close", () => this.removeClient(entry));
    ws.on("error", () => this.removeClient(entry));

    try {
      this.sendJson(ws, {
        type: "connected",
        matchId,
        since,
        instanceId: this.instanceId,
        ts: Date.now(),
      });

      const missedBalls = await this.matchStore.getBallsSince(matchId, since, 1000);
      if (ws.readyState !== WebSocket.OPEN) {
        this.removeClient(entry);
        return;
      }

      // 1. Send missed balls in strict ascending seq order
      let replayedCount = 0;
      for (const ball of missedBalls) {
        if (ball.seq <= entry.highestSentSeq) continue;
        entry.highestSentSeq = ball.seq;
        replayedCount += 1;
        this.sendJson(ws, formatBallMessage(ball));
      }

      // 2. Drain live events buffered while replay query ran, deduping by seq
      const buffered = entry.buffer;
      entry.buffer = [];
      for (const msg of buffered) {
        if (msg.type === "ball") {
          if (msg.seq <= entry.highestSentSeq) continue;
          entry.highestSentSeq = msg.seq;
        }
        this.sendJson(ws, msg);
      }

      // 3. Switch client to direct live delivery
      entry.replaying = false;

      this.sendJson(ws, {
        type: "replay_complete",
        matchId,
        replayedCount,
        lastSeq: entry.highestSentSeq,
        ts: Date.now(),
      });
    } catch (err) {
      console.error(`[ws:${matchId}] Replay failed:`, err instanceof Error ? err.message : err);
      entry.replaying = false;
      ws.close(1011, "Replay error");
    }
  }

  async publish(matchId: string, msg: RealtimeMessage): Promise<void> {
    await this.bus.publish(matchChannel(matchId), JSON.stringify(msg));
  }

  async publishBall(ball: BallRecord): Promise<void> {
    await this.publish(ball.matchId, formatBallMessage(ball));
  }

  async publishCommentary(
    matchId: string,
    seq: number,
    commentary: string
  ): Promise<void> {
    await this.publish(matchId, {
      type: "commentary",
      matchId,
      seq,
      commentary,
      ts: Date.now(),
    });
  }

  async publishChat(matchId: string, message: unknown): Promise<void> {
    await this.publish(matchId, {
      type: "chat",
      matchId,
      message,
      ts: Date.now(),
    });
  }

  async publishLeaderboard(matchId: string, leaderboard: unknown[]): Promise<void> {
    await this.publish(matchId, {
      type: "leaderboard",
      matchId,
      leaderboard,
      ts: Date.now(),
    });
  }

  async publishInningsSummary(matchId: string, summary: unknown): Promise<void> {
    await this.publish(matchId, {
      type: "innings_summary",
      matchId,
      summary,
      ts: Date.now(),
    });
  }

  async publishMatchReset(match: MatchRecord): Promise<void> {
    await this.publish(match.id, {
      type: "match_reset",
      matchId: match.id,
      cycleNumber: match.cycleNumber,
      scorecard: buildScoreSnapshot(match.state),
      lastSeq: match.lastSeq,
      ts: Date.now(),
    });
  }

  async publishReaction(matchId: string, emoji: string): Promise<void> {
    await this.publish(matchId, {
      type: "reaction",
      matchId,
      emoji,
      ts: Date.now(),
    });
  }

  async close(): Promise<void> {
    clearInterval(this.heartbeatTimer);
    for (const unsub of this.channelUnsubscribers.values()) {
      await unsub();
    }
    this.channelUnsubscribers.clear();
    this.rooms.clear();

    await new Promise<void>((resolve) => {
      this.wss.close(() => resolve());
    });
    await this.bus.close();
  }
}
