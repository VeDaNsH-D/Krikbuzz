import http from "node:http";
import { MultiProviderLlmClient } from "./ai/llmClient.js";
import { createApp } from "./app.js";
import { PostgresChatStore } from "./chat/store.js";
import { env } from "./config/env.js";
import { PostgresMatchStore } from "./cricket/matchStore.js";
import { runMigrations } from "./db/migrate.js";
import { closePool } from "./db/pool.js";
import { seedDatabase } from "./db/seed.js";
import { PostgresPredictionStore } from "./predictions/store.js";
import { InMemoryEventBus } from "./realtime/pubsub.js";
import { MatchWebSocketHub } from "./realtime/wsHub.js";
import { BallSimulatorService } from "./simulator/service.js";

async function bootstrap() {
  const matchStore = new PostgresMatchStore();
  const predictionStore = new PostgresPredictionStore();
  const chatStore = new PostgresChatStore();
  const llm = new MultiProviderLlmClient();
  const simulator = new BallSimulatorService(matchStore);
  const eventBus = new InMemoryEventBus();

  let wsHub!: MatchWebSocketHub;
  const app = createApp({
    matchStore,
    predictionStore,
    chatStore,
    llm,
    simulator,
    onChatMessage: async (matchId, message) => {
      await wsHub.publishChat(matchId, message);
    },
  });
  const server = http.createServer(app);
  wsHub = new MatchWebSocketHub(server, matchStore, {
    bus: eventBus,
    instanceId: env.instanceId,
  });

  simulator.setHooks({
    onBallRecorded: async (ball) => {
      await wsHub.publishBall(ball);
    },
    onOverCompleted: async ({ matchId, cycleNumber, innings, overNumber, overRuns }) => {
      const settled = await predictionStore.settleOver({
        matchId,
        cycleNumber,
        innings,
        overNumber,
        actualRuns: overRuns,
      });
      if (settled.length > 0) {
        const leaderboard = await predictionStore.getLeaderboard(matchId);
        await wsHub.publishLeaderboard(matchId, leaderboard);
      }
    },
    onInningsEnded: async ({ matchId, cycleNumber, innings, match }) => {
      const inn = innings === 2 ? match.state.innings[2] : match.state.innings[1];
      if (!inn) return;
      const lastOver = Math.floor(Math.max(0, inn.legalBalls - 1) / 6) + 1;
      const overRuns = inn.overRuns[lastOver] ?? 0;
      const settled = await predictionStore.settleOver({
        matchId,
        cycleNumber,
        innings,
        overNumber: lastOver,
        actualRuns: overRuns,
      });
      if (settled.length > 0) {
        const leaderboard = await predictionStore.getLeaderboard(matchId);
        await wsHub.publishLeaderboard(matchId, leaderboard);
      }
    },
    onMatchReset: async (match) => {
      await wsHub.publishMatchReset(match);
    },
  });

  if (env.databaseUrl) {
    try {
      await runMigrations();
      await seedDatabase();
      await simulator.ensureDemoMatch(env.demoMatchFormat);

      if (env.simulatorEnabled) {
        const interval = Math.min(3000, env.simulatorIntervalMs);
        simulator.startAuto("demo", {
          intervalMs: interval,
          mode: "balanced",
          autoLoop: true,
        });
        console.log(
          `[${env.instanceId}] Demo match simulator started (${interval}ms/ball, looping forever)`
        );
      }
    } catch (err) {
      console.error(
        `[${env.instanceId}] DB bootstrap failed (server will still start for health checks):`,
        err instanceof Error ? err.message : err
      );
    }
  } else {
    console.warn(
      `[${env.instanceId}] DATABASE_URL is empty — configure .env to enable live persistence and demo simulator.`
    );
  }

  server.listen(env.port, () => {
    console.log(
      `[${env.instanceId}] Krikbuzz server listening on http://localhost:${env.port} (ws://localhost:${env.port}/ws)`
    );
  });

  function shutdown(signal: string) {
    console.log(`[${env.instanceId}] Received ${signal}, shutting down...`);
    simulator.stopAll();
    void wsHub
      .close()
      .then(() => new Promise<void>((resolve) => server.close(() => resolve())))
      .then(() => closePool())
      .finally(() => process.exit(0));
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

void bootstrap();
