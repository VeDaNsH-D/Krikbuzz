import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env so server and client share one config file locally
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config();

function parseBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  return value.toLowerCase() === "true" || value === "1";
}

function parseIntOr(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: parseIntOr(process.env.PORT, 3000),
  instanceId: process.env.INSTANCE_ID ?? "api-1",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",

  databaseUrl: process.env.DATABASE_URL ?? "",
  databaseSsl: parseBool(process.env.DATABASE_SSL, false),

  jwtSecret: process.env.JWT_SECRET ?? "dev-only-insecure-secret-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",

  adminEmail: process.env.ADMIN_EMAIL ?? "admin@krikbuzz.live",
  adminPassword: process.env.ADMIN_PASSWORD ?? "admin1234",
  adminName: process.env.ADMIN_NAME ?? "Match Admin",

  simulatorEnabled: parseBool(process.env.SIMULATOR_ENABLED, true),
  simulatorIntervalMs: parseIntOr(process.env.SIMULATOR_INTERVAL_MS, 2500),
  demoMatchFormat: process.env.DEMO_MATCH_FORMAT ?? "BLITZ_2",

  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite",
  groqApiKey: process.env.GROQ_API_KEY ?? "",
  groqModel: process.env.GROQ_MODEL ?? "llama-3.1-8b-instant",

  redisUrl: process.env.REDIS_URL ?? "",

  vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY ?? "",
  vapidSubject: process.env.VAPID_SUBJECT ?? "mailto:admin@krikbuzz.live",
} as const;
