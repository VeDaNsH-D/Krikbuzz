import path from "node:path";
import { fileURLToPath } from "node:url";
import { closePool, getPool } from "./pool.js";
import { SCHEMA_SQL } from "./schema.js";

export async function runMigrations(): Promise<void> {
  const pool = getPool();
  await pool.query(SCHEMA_SQL);
  console.log("[db] Schema migrations applied successfully.");
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);

if (isDirectRun) {
  runMigrations()
    .catch((err) => {
      console.error("[db] Migration failed:", err);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
