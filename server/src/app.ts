import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { type LlmClient, MultiProviderLlmClient } from "./ai/llmClient.js";
import {
  type InningsSummaryStore,
  PostgresInningsSummaryStore,
} from "./ai/summaryStore.js";
import { requireAdmin, requireAuth } from "./auth/middleware.js";
import type { GoogleTokenVerifier } from "./auth/google.js";
import type { UserStore } from "./auth/types.js";
import { PostgresUserStore } from "./auth/userStore.js";
import { type ChatMessageRecord, type ChatStore, PostgresChatStore } from "./chat/store.js";
import { env } from "./config/env.js";
import { type MatchStore, PostgresMatchStore } from "./cricket/matchStore.js";
import { CricketNewsService } from "./news/service.js";
import { PostgresPushStore, WicketPushService } from "./notifications/pushService.js";
import {
  PostgresPredictionStore,
  type PredictionStore,
} from "./predictions/store.js";
import { type AskCacheStats, createAiRouter } from "./routes/ai.js";
import { createAuthRouter } from "./routes/auth.js";
import { createChatRouter } from "./routes/chat.js";
import { createMatchesRouter } from "./routes/matches.js";
import { createNewsRouter } from "./routes/news.js";
import { createPlayersRouter } from "./routes/players.js";
import { createPredictionsRouter } from "./routes/predictions.js";
import { createPushRouter } from "./routes/push.js";
import { BallSimulatorService } from "./simulator/service.js";

export interface AppDeps {
  userStore?: UserStore;
  matchStore?: MatchStore;
  predictionStore?: PredictionStore;
  chatStore?: ChatStore;
  summaryStore?: InningsSummaryStore;
  pushService?: WicketPushService;
  newsService?: CricketNewsService;
  llm?: LlmClient;
  simulator?: BallSimulatorService;
  onChatMessage?: (matchId: string, message: ChatMessageRecord) => void | Promise<void>;
  onReaction?: (matchId: string, emoji: string) => void | Promise<void>;
  getRuntimeStats?: () => { instanceId: string; busKind: string; wsConnections: number };
  googleClientId?: string;
  verifyGoogle?: GoogleTokenVerifier;
}

export function createApp(deps: AppDeps = {}) {
  const app = express();
  const userStore = deps.userStore ?? new PostgresUserStore();
  const matchStore = deps.matchStore ?? new PostgresMatchStore();
  const predictionStore = deps.predictionStore ?? new PostgresPredictionStore();
  const chatStore = deps.chatStore ?? new PostgresChatStore();
  const summaryStore = deps.summaryStore ?? new PostgresInningsSummaryStore();
  const pushService = deps.pushService ?? new WicketPushService(new PostgresPushStore());
  const llm = deps.llm ?? new MultiProviderLlmClient();
  const newsService = deps.newsService ?? new CricketNewsService(llm);
  const simulator = deps.simulator ?? new BallSimulatorService(matchStore);

  const allowedOrigins = env.corsOrigin
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
          cb(null, true);
          return;
        }
        cb(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "1mb" }));

  let latestAskCache: AskCacheStats = { size: 0, hits: 0, misses: 0 };

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/health/runtime", (_req, res) => {
    res.json(
      deps.getRuntimeStats?.() ?? {
        instanceId: env.instanceId,
        busKind: "memory",
        wsConnections: 0,
      }
    );
  });

  app.get("/api/admin/metrics", requireAuth, requireAdmin, (_req, res) => {
    const runtime = deps.getRuntimeStats?.() ?? {
      instanceId: env.instanceId,
      busKind: "memory",
      wsConnections: 0,
    };
    const mem = process.memoryUsage();
    res.json({
      ...runtime,
      uptimeSec: Math.round(process.uptime()),
      memoryMb: Math.round(mem.rss / (1024 * 1024)),
      askCache: latestAskCache,
      aiProviders: llm.getTelemetry?.() ?? null,
    });
  });

  app.use("/api", createPushRouter(pushService));
  app.use("/api/news", createNewsRouter(newsService));
  app.use("/api/players", createPlayersRouter());
  app.use(
    "/api/auth",
    createAuthRouter(userStore, {
      googleClientId: deps.googleClientId,
      verifyGoogle: deps.verifyGoogle,
    })
  );
  app.use("/api/matches", createMatchesRouter(matchStore, simulator));
  app.use("/api/matches/:id", createPredictionsRouter(matchStore, predictionStore));
  app.use(
    "/api/matches/:id",
    createChatRouter({
      matchStore,
      chatStore,
      llm,
      onMessageCreated: deps.onChatMessage,
      onReaction: deps.onReaction,
    })
  );
  app.use(
    "/api/matches/:id",
    createAiRouter({
      matchStore,
      summaryStore,
      llm,
      onCacheStats: (s) => {
        latestAskCache = s;
      },
    })
  );

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("[api] Unhandled error:", err.message);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
