import http from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";

const app = createApp();
const server = http.createServer(app);

server.listen(env.port, () => {
  console.log(`[${env.instanceId}] Krikbuzz server listening on http://localhost:${env.port}`);
});

function shutdown(signal: string) {
  console.log(`[${env.instanceId}] Received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
