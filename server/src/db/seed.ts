import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { closePool, getPool } from "./pool.js";

const FORMAT_OVERS: Record<string, number> = {
  SUPER_OVER: 1,
  BLITZ_2: 2,
  MINI_5: 5,
  T10: 10,
  T20: 20,
  ODI: 50,
};

export async function seedDatabase(): Promise<void> {
  const pool = getPool();

  const adminEmail = env.adminEmail.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(env.adminPassword, 10);

  await pool.query(
    `
    INSERT INTO users (email, password_hash, name, role)
    VALUES ($1, $2, $3, 'admin')
    ON CONFLICT (email) DO UPDATE
    SET role = 'admin',
        name = EXCLUDED.name,
        password_hash = EXCLUDED.password_hash
    `,
    [adminEmail, passwordHash, env.adminName]
  );
  console.log(`[db] Seeded admin user: ${adminEmail}`);

  const format = env.demoMatchFormat in FORMAT_OVERS ? env.demoMatchFormat : "BLITZ_2";
  const oversPerInnings = FORMAT_OVERS[format];

  await pool.query(
    `
    INSERT INTO matches (
      id, title, format, overs_per_innings,
      team_a, team_b, team_a_short, team_b_short,
      venue, status, current_innings,
      toss_winner, toss_decision, batting_team, bowling_team,
      is_demo
    )
    VALUES (
      'demo',
      'India vs Australia · Live Demo',
      $1,
      $2,
      'India',
      'Australia',
      'IND',
      'AUS',
      'Wankhede Stadium, Mumbai',
      'live',
      1,
      'India',
      'bat',
      'India',
      'Australia',
      TRUE
    )
    ON CONFLICT (id) DO NOTHING
    `,
    [format, oversPerInnings]
  );
  console.log(`[db] Ensured demo match exists (format=${format}, overs=${oversPerInnings}).`);
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);

if (isDirectRun) {
  seedDatabase()
    .catch((err) => {
      console.error("[db] Seed failed:", err);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
