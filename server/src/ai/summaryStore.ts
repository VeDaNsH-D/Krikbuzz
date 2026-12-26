import { query } from "../db/pool.js";

export interface InningsSummaryRecord {
  id: string;
  matchId: string;
  cycleNumber: number;
  innings: 1 | 2;
  team: string;
  summary: string;
  highlights: string[];
  stats: Record<string, unknown>;
  createdAt: string;
}

export interface InningsSummaryStore {
  upsert(input: {
    matchId: string;
    cycleNumber: number;
    innings: 1 | 2;
    team: string;
    summary: string;
    highlights: string[];
    stats: Record<string, unknown>;
  }): Promise<InningsSummaryRecord>;
  listByMatch(matchId: string, cycleNumber?: number): Promise<InningsSummaryRecord[]>;
}

interface DbSummaryRow {
  id: string;
  match_id: string;
  cycle_number: number;
  innings: 1 | 2;
  team: string;
  summary: string;
  highlights: string[];
  stats: Record<string, unknown>;
  created_at: Date | string;
}

function mapRow(row: DbSummaryRow): InningsSummaryRecord {
  return {
    id: row.id,
    matchId: row.match_id,
    cycleNumber: row.cycle_number,
    innings: row.innings,
    team: row.team,
    summary: row.summary,
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    stats: row.stats ?? {},
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

export class PostgresInningsSummaryStore implements InningsSummaryStore {
  async upsert(input: {
    matchId: string;
    cycleNumber: number;
    innings: 1 | 2;
    team: string;
    summary: string;
    highlights: string[];
    stats: Record<string, unknown>;
  }): Promise<InningsSummaryRecord> {
    const res = await query<DbSummaryRow>(
      `INSERT INTO innings_summaries (
         match_id, cycle_number, innings, team, summary, highlights, stats
       )
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
       ON CONFLICT (match_id, cycle_number, innings) DO UPDATE
       SET summary = EXCLUDED.summary,
           highlights = EXCLUDED.highlights,
           stats = EXCLUDED.stats
       RETURNING *`,
      [
        input.matchId,
        input.cycleNumber,
        input.innings,
        input.team,
        input.summary,
        JSON.stringify(input.highlights),
        JSON.stringify(input.stats),
      ]
    );
    return mapRow(res.rows[0]);
  }

  async listByMatch(matchId: string, cycleNumber?: number): Promise<InningsSummaryRecord[]> {
    if (cycleNumber !== undefined) {
      const res = await query<DbSummaryRow>(
        `SELECT * FROM innings_summaries
         WHERE match_id = $1 AND cycle_number = $2
         ORDER BY innings ASC`,
        [matchId, cycleNumber]
      );
      return res.rows.map(mapRow);
    }

    const res = await query<DbSummaryRow>(
      `SELECT * FROM innings_summaries
       WHERE match_id = $1
       ORDER BY cycle_number DESC, innings ASC
       LIMIT 10`,
      [matchId]
    );
    return res.rows.map(mapRow);
  }
}
