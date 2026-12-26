import { query, withTransaction } from "../db/pool.js";
import { type RunsBucket, scorePrediction } from "./scoring.js";

export interface PredictionRecord {
  id: string;
  matchId: string;
  cycleNumber: number;
  userId: string;
  innings: 1 | 2;
  overNumber: number;
  bucket: RunsBucket;
  actualRuns: number | null;
  actualBucket: RunsBucket | null;
  pointsAwarded: number | null;
  settledAt: string | null;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  userName: string;
  points: number;
  exactHits: number;
  adjacentHits: number;
  totalPredictions: number;
  settledPredictions: number;
}

export class DuplicatePredictionError extends Error {
  constructor() {
    super("You already submitted a prediction for this over.");
    this.name = "DuplicatePredictionError";
  }
}

export interface PredictionStore {
  create(input: {
    matchId: string;
    cycleNumber: number;
    userId: string;
    innings: 1 | 2;
    overNumber: number;
    bucket: RunsBucket;
  }): Promise<PredictionRecord>;
  listByUser(matchId: string, cycleNumber: number, userId: string): Promise<PredictionRecord[]>;
  settleOver(input: {
    matchId: string;
    cycleNumber: number;
    innings: 1 | 2;
    overNumber: number;
    actualRuns: number;
  }): Promise<PredictionRecord[]>;
  getLeaderboard(matchId: string, limit?: number): Promise<LeaderboardEntry[]>;
}

interface DbPredictionRow {
  id: string;
  match_id: string;
  cycle_number: number;
  user_id: string;
  innings: 1 | 2;
  over_number: number;
  bucket: RunsBucket;
  actual_runs: number | null;
  actual_bucket: RunsBucket | null;
  points_awarded: number | null;
  settled_at: Date | string | null;
  created_at: Date | string;
}

function iso(v: Date | string): string {
  return v instanceof Date ? v.toISOString() : v;
}

function mapRow(row: DbPredictionRow): PredictionRecord {
  return {
    id: row.id,
    matchId: row.match_id,
    cycleNumber: row.cycle_number,
    userId: row.user_id,
    innings: row.innings,
    overNumber: row.over_number,
    bucket: row.bucket,
    actualRuns: row.actual_runs,
    actualBucket: row.actual_bucket,
    pointsAwarded: row.points_awarded,
    settledAt: row.settled_at ? iso(row.settled_at) : null,
    createdAt: iso(row.created_at),
  };
}

export class PostgresPredictionStore implements PredictionStore {
  async create(input: {
    matchId: string;
    cycleNumber: number;
    userId: string;
    innings: 1 | 2;
    overNumber: number;
    bucket: RunsBucket;
  }): Promise<PredictionRecord> {
    try {
      const res = await query<DbPredictionRow>(
        `INSERT INTO predictions (match_id, cycle_number, user_id, innings, over_number, bucket)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          input.matchId,
          input.cycleNumber,
          input.userId,
          input.innings,
          input.overNumber,
          input.bucket,
        ]
      );
      return mapRow(res.rows[0]);
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "23505") {
        throw new DuplicatePredictionError();
      }
      throw err;
    }
  }

  async listByUser(
    matchId: string,
    cycleNumber: number,
    userId: string
  ): Promise<PredictionRecord[]> {
    const res = await query<DbPredictionRow>(
      `SELECT *
       FROM predictions
       WHERE match_id = $1 AND cycle_number = $2 AND user_id = $3
       ORDER BY innings ASC, over_number ASC`,
      [matchId, cycleNumber, userId]
    );
    return res.rows.map(mapRow);
  }

  async settleOver(input: {
    matchId: string;
    cycleNumber: number;
    innings: 1 | 2;
    overNumber: number;
    actualRuns: number;
  }): Promise<PredictionRecord[]> {
    return withTransaction(async (client) => {
      const pending = await client.query<DbPredictionRow>(
        `SELECT *
         FROM predictions
         WHERE match_id = $1
           AND cycle_number = $2
           AND innings = $3
           AND over_number = $4
           AND settled_at IS NULL
         FOR UPDATE`,
        [input.matchId, input.cycleNumber, input.innings, input.overNumber]
      );

      const settled: PredictionRecord[] = [];
      for (const row of pending.rows) {
        const { actualBucket, points } = scorePrediction(row.bucket, input.actualRuns);
        const updated = await client.query<DbPredictionRow>(
          `UPDATE predictions
           SET actual_runs = $2,
               actual_bucket = $3,
               points_awarded = $4,
               settled_at = NOW()
           WHERE id = $1
           RETURNING *`,
          [row.id, input.actualRuns, actualBucket, points]
        );
        settled.push(mapRow(updated.rows[0]));
      }
      return settled;
    });
  }

  async getLeaderboard(matchId: string, limit = 50): Promise<LeaderboardEntry[]> {
    const res = await query<{
      user_id: string;
      user_name: string;
      points: string | number;
      exact_hits: string | number;
      adjacent_hits: string | number;
      total_predictions: string | number;
      settled_predictions: string | number;
    }>(
      `SELECT
         p.user_id,
         u.name AS user_name,
         COALESCE(SUM(p.points_awarded), 0) AS points,
         COUNT(*) FILTER (WHERE p.points_awarded = 10) AS exact_hits,
         COUNT(*) FILTER (WHERE p.points_awarded = 3) AS adjacent_hits,
         COUNT(*) AS total_predictions,
         COUNT(*) FILTER (WHERE p.settled_at IS NOT NULL) AS settled_predictions
       FROM predictions p
       JOIN users u ON u.id = p.user_id
       WHERE p.match_id = $1
       GROUP BY p.user_id, u.name
       ORDER BY points DESC, exact_hits DESC, settled_predictions DESC, u.name ASC
       LIMIT $2`,
      [matchId, limit]
    );

    return res.rows.map((r, idx) => ({
      rank: idx + 1,
      userId: r.user_id,
      userName: r.user_name,
      points: Number(r.points),
      exactHits: Number(r.exact_hits),
      adjacentHits: Number(r.adjacent_hits),
      totalPredictions: Number(r.total_predictions),
      settledPredictions: Number(r.settled_predictions),
    }));
  }
}
