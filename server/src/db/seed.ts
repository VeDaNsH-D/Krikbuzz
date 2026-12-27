import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { createInitialMatchState } from "../cricket/engine.js";
import { resolveFormat } from "../cricket/formats.js";
import { getTeamByNameOrShort } from "../cricket/teams.js";
import { closePool, getPool } from "./pool.js";

const SHOWCASE_MATCHES = [
  {
    id: "eng-sa-t20",
    title: "England vs South Africa · 2nd T20I",
    format: "T20",
    teamA: "England",
    teamB: "South Africa",
    venue: "Eden Gardens, Kolkata",
  },
  {
    id: "mi-csk-mini",
    title: "Mumbai vs Chennai · Rivalry Blitz",
    format: "MINI_5",
    teamA: "Mumbai Indians",
    teamB: "Chennai Super Kings",
    venue: "M. A. Chidambaram Stadium, Chennai",
  },
  {
    id: "aus-eng-so",
    title: "Australia vs England · Super Over",
    format: "SUPER_OVER",
    teamA: "Australia",
    teamB: "England",
    venue: "Melbourne Cricket Ground, Melbourne",
  },
];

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

  const demoSpec = resolveFormat(env.demoMatchFormat);
  const demoState = createInitialMatchState({
    format: demoSpec.id,
    teamA: "India",
    teamB: "Australia",
    teamAShort: "IND",
    teamBShort: "AUS",
    cycleNumber: 1,
  });

  await pool.query(
    `
    INSERT INTO matches (
      id, title, format, overs_per_innings,
      team_a, team_b, team_a_short, team_b_short,
      venue, status, current_innings,
      toss_winner, toss_decision, batting_team, bowling_team,
      state, is_demo
    )
    VALUES (
      'demo',
      'India vs Australia · Live Demo',
      $1, $2,
      'India', 'Australia', 'IND', 'AUS',
      'Wankhede Stadium, Mumbai',
      'live', 1,
      'India', 'bat', 'India', 'Australia',
      $3::jsonb, TRUE
    )
    ON CONFLICT (id) DO NOTHING
    `,
    [demoSpec.id, demoSpec.oversPerInnings, JSON.stringify(demoState)]
  );

  for (const m of SHOWCASE_MATCHES) {
    const spec = resolveFormat(m.format);
    const tA = getTeamByNameOrShort(m.teamA);
    const tB = getTeamByNameOrShort(m.teamB);
    const state = createInitialMatchState({
      format: spec.id,
      teamA: tA.name,
      teamB: tB.name,
      teamAShort: tA.shortName,
      teamBShort: tB.shortName,
      cycleNumber: 1,
    });

    await pool.query(
      `
      INSERT INTO matches (
        id, title, format, overs_per_innings,
        team_a, team_b, team_a_short, team_b_short,
        venue, status, current_innings,
        toss_winner, toss_decision, batting_team, bowling_team,
        state, is_demo
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'live',1,$5,'bat',$5,$6,$10::jsonb,FALSE)
      ON CONFLICT (id) DO NOTHING
      `,
      [
        m.id,
        m.title,
        spec.id,
        spec.oversPerInnings,
        tA.name,
        tB.name,
        tA.shortName,
        tB.shortName,
        m.venue,
        JSON.stringify(state),
      ]
    );
  }

  console.log(
    `[db] Ensured demo match (${demoSpec.id}) and ${SHOWCASE_MATCHES.length} showcase matches exist.`
  );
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
