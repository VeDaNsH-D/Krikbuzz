import type {
  BallRecord,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  MatchDetail,
  MatchSummary,
  MetaOptions,
  NewsHubPayload,
  PlayerProfile,
  PredictionRecord,
  RunsBucket,
  SimulatorConfig,
  User,
} from "./types";

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";
const TOKEN_KEY = "krikbuzz_token";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function cacheScorecardSnapshot(match: MatchSummary): void {
  try {
    localStorage.setItem(`krikbuzz_score_${match.id}`, JSON.stringify(match));
  } catch {
    // ignore storage errors
  }
}

export function readCachedScorecard(matchId: string): MatchSummary | null {
  try {
    const raw = localStorage.getItem(`krikbuzz_score_${matchId}`);
    return raw ? (JSON.parse(raw) as MatchSummary) : null;
  } catch {
    return null;
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg =
      typeof data.reason === "string"
        ? `${String(data.error ?? "Blocked")}: ${data.reason}`
        : typeof data.error === "string"
          ? data.error
          : `Request failed (${res.status})`;
    throw new ApiError(res.status, msg, data);
  }

  return data as T;
}

export const api = {
  signup(body: { email: string; password: string; name: string }) {
    return apiRequest<{ token: string; user: User }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  login(body: { email: string; password: string }) {
    return apiRequest<{ token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  me() {
    return apiRequest<{ user: User }>("/api/auth/me");
  },

  getAuthConfig() {
    return apiRequest<{ googleEnabled: boolean; googleClientId: string | null }>(
      "/api/auth/config"
    );
  },

  loginWithGoogle(credential: string) {
    return apiRequest<{ token: string; user: User }>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential }),
    });
  },

  listMatches() {
    return apiRequest<{ matches: MatchSummary[] }>("/api/matches");
  },

  getMatchDetail(matchId: string) {
    return apiRequest<{ match: MatchDetail }>(
      `/api/matches/${encodeURIComponent(matchId)}`
    );
  },

  getMetaOptions() {
    return apiRequest<MetaOptions>("/api/matches/meta/options");
  },

  getBalls(matchId: string, since = 0) {
    return apiRequest<{ balls: BallRecord[] }>(`/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}`);
  },

  getSimulator(matchId: string) {
    return apiRequest<{ simulator: SimulatorConfig }>(
      `/api/matches/${encodeURIComponent(matchId)}/simulator`
    );
  },

  simulate(matchId: string, body: Record<string, unknown>) {
    return apiRequest<{
      match: MatchSummary;
      ball?: BallRecord | null;
      balls?: BallRecord[];
      simulator: SimulatorConfig;
    }>(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  createMatch(body: { id?: string; format: string; teamA: string; teamB: string; venue?: string }) {
    return apiRequest<{ match: MatchSummary }>("/api/matches", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  submitPrediction(matchId: string, body: { innings: 1 | 2; over: number; bucket: RunsBucket }) {
    return apiRequest<{ prediction: PredictionRecord }>(
      `/api/matches/${encodeURIComponent(matchId)}/predictions`,
      {
        method: "POST",
        body: JSON.stringify(body),
      }
    );
  },

  getMyPredictions(matchId: string) {
    return apiRequest<{
      predictions: PredictionRecord[];
      nextOpenOver: { innings: 1 | 2; over: number } | null;
    }>(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`);
  },

  getLeaderboard(matchId: string) {
    return apiRequest<{ leaderboard: LeaderboardEntry[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/leaderboard`
    );
  },

  getChat(matchId: string) {
    return apiRequest<{ messages: ChatMessage[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/chat?limit=60`
    );
  },

  sendChat(matchId: string, text: string) {
    return apiRequest<{ message: ChatMessage }>(
      `/api/matches/${encodeURIComponent(matchId)}/chat`,
      {
        method: "POST",
        body: JSON.stringify({ text }),
      }
    );
  },

  sendReaction(matchId: string, emoji: string) {
    return apiRequest<{ ok: boolean; emoji: string }>(
      `/api/matches/${encodeURIComponent(matchId)}/reactions`,
      {
        method: "POST",
        body: JSON.stringify({ emoji }),
      }
    );
  },

  askMatch(matchId: string, question: string) {
    return apiRequest<{ answer: string; grounded: boolean; source: string; cached?: boolean }>(
      `/api/matches/${encodeURIComponent(matchId)}/ask`,
      {
        method: "POST",
        body: JSON.stringify({ question }),
      }
    );
  },

  getAdminMetrics() {
    return apiRequest<{
      instanceId: string;
      busKind: string;
      wsConnections: number;
      uptimeSec: number;
      memoryMb: number;
      askCache: { size: number; hits: number; misses: number };
      aiProviders: Record<
        "gemini" | "groq",
        {
          configured: boolean;
          calls: number;
          successes: number;
          rateLimits: number;
          cooldownRemainingSec: number;
        }
      > | null;
    }>("/api/admin/metrics");
  },

  getSummaries(matchId: string) {
    return apiRequest<{ summaries: InningsSummary[] }>(
      `/api/matches/${encodeURIComponent(matchId)}/summaries`
    );
  },

  getPushConfig() {
    return apiRequest<{ enabled: boolean; publicKey: string | null }>("/api/push/config");
  },

  subscribePush(matchId: string, subscription: PushSubscriptionJSON) {
    return apiRequest<{ ok: boolean }>(`/api/matches/${encodeURIComponent(matchId)}/push/subscribe`, {
      method: "POST",
      body: JSON.stringify({ subscription }),
    });
  },

  getNews() {
    return apiRequest<NewsHubPayload>("/api/news");
  },

  refreshNews() {
    return apiRequest<NewsHubPayload>("/api/news/refresh", {
      method: "POST",
    });
  },

  listPlayers(params?: { team?: string; role?: string; q?: string }) {
    const qs = new URLSearchParams();
    if (params?.team && params.team !== "ALL") qs.set("team", params.team);
    if (params?.role && params.role !== "all") qs.set("role", params.role);
    if (params?.q) qs.set("q", params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return apiRequest<{ players: PlayerProfile[] }>(`/api/players${suffix}`);
  },

  getPlayer(slug: string) {
    return apiRequest<{ player: PlayerProfile }>(`/api/players/${encodeURIComponent(slug)}`);
  },
};

export function getWsBaseUrl(): string {
  const configured = (import.meta.env.VITE_WS_URL as string | undefined)?.replace(/\/$/, "");
  if (configured) return configured;
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}`;
}
