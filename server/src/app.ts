import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import type { UserStore } from "./auth/types.js";
import { PostgresUserStore } from "./auth/userStore.js";
import { env } from "./config/env.js";
import { type MatchStore, PostgresMatchStore } from "./cricket/matchStore.js";
import {
  PostgresPredictionStore,
  type PredictionStore,
} from "./predictions/store.js";
import { createAuthRouter } from "./routes/auth.js";
import { createMatchesRouter } from "./routes/matches.js";
import { createPredictionsRouter } from "./routes/predictions.js";
import { BallSimulatorService } from "./simulator/service.js";

export interface AppDeps {
  userStore?: UserStore;
  matchStore?: MatchStore;
  predictionStore?: PredictionStore;
  simulator?: BallSimulatorService;
}

export function createApp(deps: AppDeps = {}) {
  const app = express();
  const userStore = deps.userStore ?? new PostgresUserStore();
  const matchStore = deps.matchStore ?? new PostgresMatchStore();
  const predictionStore = deps.predictionStore ?? new PostgresPredictionStore();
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

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", createAuthRouter(userStore));
  app.use("/api/matches", createMatchesRouter(matchStore, simulator));
  app.use("/api/matches/:id", createPredictionsRouter(matchStore, predictionStore));

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("[api] Unhandled error:", err.message);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
