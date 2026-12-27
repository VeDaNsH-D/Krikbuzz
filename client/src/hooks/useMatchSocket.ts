import { useEffect, useRef, useState } from "react";
import { getWsBaseUrl } from "../api";
import type {
  BallRecord,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  ScoreSnapshot,
} from "../types";

export type ConnectionState = "connecting" | "live" | "reconnecting" | "offline";

interface Handlers {
  onBall: (ball: BallRecord, scorecard: ScoreSnapshot) => void;
  onCommentary: (seq: number, commentary: string) => void;
  onChat: (message: ChatMessage) => void;
  onLeaderboard: (entries: LeaderboardEntry[]) => void;
  onInningsSummary: (summary: InningsSummary) => void;
  onMatchReset: (cycleNumber: number, scorecard: ScoreSnapshot, lastSeq: number) => void;
  onReaction?: (emoji: string) => void;
}

export function useMatchSocket(
  matchId: string,
  initialSince: number,
  handlers: Handlers
): { status: ConnectionState; lastSeq: number } {
  const [status, setStatus] = useState<ConnectionState>("connecting");
  const [lastSeq, setLastSeq] = useState<number>(initialSince);
  const lastSeqRef = useRef<number>(initialSince);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    lastSeqRef.current = initialSince;
    setLastSeq(initialSince);
  }, [matchId, initialSince]);

  useEffect(() => {
    if (!matchId) return;

    let disposed = false;
    let ws: WebSocket | null = null;
    let retryTimer: number | null = null;
    let pingTimer: number | null = null;
    let attempt = 0;

    function connect() {
      if (disposed) return;

      const since = lastSeqRef.current;
      const wsUrl = `${getWsBaseUrl()}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`;
      setStatus(attempt === 0 ? "connecting" : "reconnecting");

      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        if (disposed) return;
        attempt = 0;
        setStatus("live");
        pingTimer = window.setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "ping" }));
          }
        }, 20_000);
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const msg = JSON.parse(event.data as string) as Record<string, unknown>;
          switch (msg.type) {
            case "ball": {
              const seq = Number(msg.seq);
              if (Number.isFinite(seq) && seq > lastSeqRef.current) {
                lastSeqRef.current = seq;
                setLastSeq(seq);
              }
              handlersRef.current.onBall(
                msg.ball as BallRecord,
                msg.scorecard as ScoreSnapshot
              );
              break;
            }
            case "commentary":
              handlersRef.current.onCommentary(
                Number(msg.seq),
                String(msg.commentary ?? "")
              );
              break;
            case "chat":
              handlersRef.current.onChat(msg.message as ChatMessage);
              break;
            case "leaderboard":
              handlersRef.current.onLeaderboard(msg.leaderboard as LeaderboardEntry[]);
              break;
            case "innings_summary":
              handlersRef.current.onInningsSummary(msg.summary as InningsSummary);
              break;
            case "match_reset":
              handlersRef.current.onMatchReset(
                Number(msg.cycleNumber),
                msg.scorecard as ScoreSnapshot,
                Number(msg.lastSeq ?? lastSeqRef.current)
              );
              break;
            case "reaction":
              handlersRef.current.onReaction?.(String(msg.emoji ?? "🔥"));
              break;
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (pingTimer) {
          window.clearInterval(pingTimer);
          pingTimer = null;
        }
        if (disposed) return;
        attempt += 1;
        setStatus(navigator.onLine ? "reconnecting" : "offline");
        const delay = Math.min(8000, 400 * Math.pow(1.6, attempt));
        retryTimer = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws?.close();
      };
    }

    const handleOnline = () => {
      if (!disposed && (!ws || ws.readyState === WebSocket.CLOSED)) {
        attempt = 0;
        connect();
      }
    };
    const handleOffline = () => {
      if (!disposed) setStatus("offline");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    connect();

    return () => {
      disposed = true;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (retryTimer) window.clearTimeout(retryTimer);
      if (pingTimer) window.clearInterval(pingTimer);
      ws?.close();
    };
  }, [matchId]);

  return { status, lastSeq };
}
