import { query, withTransaction } from "../db/pool.js";
import { buildScoreSnapshot, createInitialMatchState } from "./engine.js";
import type { MatchFormat } from "./formats.js";
import type { BallRecord, MatchRecord, MatchState, MatchStatus } from "./types.js";

export interface MatchStore {
  listMatches(): Promise<MatchRecord[]>;
  getMatchById(id: string): Promise<MatchRecord | null>;
  createMatch(input: {
    id: string;
    title: string;
    format: MatchFormat;
    oversPerInnings: number;
    teamA: string;
    teamB: string;
    teamAShort: string;
    teamBShort: string;
    venue: string;
    isDemo?: boolean;
    state: MatchState;
  }): Promise<MatchRecord>;
  getBallsSince(matchId: string, sinceSeq: number, limit?: number): Promise<BallRecord[]>;
  getCycleBalls(matchId: string, cycleNumber: number, innings?: 1 | 2): Promise<BallRecord[]>;
  getOverRuns(
    matchId: string,
    cycleNumber: number,
    innings: 1 | 2,
    overNumber: number
  ): Promise<number>;
  recordBall(
    matchId: string,
    nextState: MatchState,
    ball: Omit<BallRecord, "matchId" | "seq" | "createdAt">
  ): Promise<BallRecord>;
  updateBallCommentary(matchId: string, seq: number, commentary: string): Promise<void>;
  updateMatchState(matchId: string, nextState: MatchState): Promise<MatchRecord>;
}

interface DbMatchRow {
  id: string;
  title: string;
  format: MatchFormat;
  overs_per_innings: number;
  team_a: string;
  team_b: string;
  team_a_short: string;
  team_b_short: string;
  venue: string;
  status: MatchStatus;
  current_innings: 1 | 2;
  toss_winner: string | null;
  toss_decision: string | null;
  batting_team: string | null;
  bowling_team: string | null;
  last_seq: number;
  cycle_number: number;
  state: MatchState;
  result_text: string | null;
  is_demo: boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

interface DbBallRow {
  match_id: string;
  seq: number;
  cycle_number: number;
  innings: 1 | 2;
  over_number: number;
  ball_in_over: number;
  display_over: string;
  batting_team: string;
  bowling_team: string;
  batter: string;
  non_striker: string;
  bowler: string;
  runs_off_bat: number;
  extras: number;
  extra_type: BallRecord["extraType"];
  total_runs: number;
  is_legal: boolean;
  is_wicket: boolean;
  wicket_type: string | null;
  dismissed_batter: string | null;
  event_label: string;
  commentary: string | null;
  score_snapshot: BallRecord["scoreSnapshot"];
  created_at: Date | string;
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function mapMatchRow(row: DbMatchRow): MatchRecord {
  const hasState = row.state && typeof row.state === "object" && "innings" in row.state;
  const state = hasState
    ? row.state
    : createInitialMatchState({
        format: row.format,
        teamA: row.team_a,
        teamB: row.team_b,
        teamAShort: row.team_a_short,
        teamBShort: row.team_b_short,
        cycleNumber: row.cycle_number || 1,
      });

  return {
    id: row.id,
    title: row.title,
    format: row.format,
    oversPerInnings: row.overs_per_innings,
    teamA: row.team_a,
    teamB: row.team_b,
    teamAShort: row.team_a_short,
    teamBShort: row.team_b_short,
    venue: row.venue,
    status: state.status ?? row.status,
    currentInnings: state.currentInnings ?? row.current_innings,
    tossWinner: row.toss_winner,
    tossDecision: row.toss_decision,
    battingTeam: row.batting_team,
    bowlingTeam: row.bowling_team,
    lastSeq: row.last_seq,
    cycleNumber: state.cycleNumber ?? row.cycle_number,
    state,
    resultText: state.resultText ?? row.result_text,
    isDemo: row.is_demo,
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
  };
}

function mapBallRow(row: DbBallRow): BallRecord {
  return {
    matchId: row.match_id,
    seq: row.seq,
    cycleNumber: row.cycle_number,
    innings: row.innings,
    overNumber: row.over_number,
    ballInOver: row.ball_in_over,
    displayOver: row.display_over,
    battingTeam: row.batting_team,
    bowlingTeam: row.bowling_team,
    batter: row.batter,
    nonStriker: row.non_striker,
    bowler: row.bowler,
    runsOffBat: row.runs_off_bat,
    extras: row.extras,
    extraType: row.extra_type,
    totalRuns: row.total_runs,
    isLegal: row.is_legal,
    isWicket: row.is_wicket,
    wicketType: row.wicket_type,
    dismissedBatter: row.dismissed_batter,
    eventLabel: row.event_label,
    commentary: row.commentary,
    scoreSnapshot: row.score_snapshot,
    createdAt: iso(row.created_at),
  };
}

export class PostgresMatchStore implements MatchStore {
  async listMatches(): Promise<MatchRecord[]> {
    const res = await query<DbMatchRow>(
      `SELECT * FROM matches ORDER BY is_demo DESC, updated_at DESC`
    );
    return res.rows.map(mapMatchRow);
  }

  async getMatchById(id: string): Promise<MatchRecord | null> {
    const res = await query<DbMatchRow>(
      `SELECT * FROM matches WHERE id = $1 LIMIT 1`,
      [id]
    );
    return res.rows[0] ? mapMatchRow(res.rows[0]) : null;
  }

  async createMatch(input: {
    id: string;
    title: string;
    format: MatchFormat;
    oversPerInnings: number;
    teamA: string;
    teamB: string;
    teamAShort: string;
    teamBShort: string;
    venue: string;
    isDemo?: boolean;
    state: MatchState;
  }): Promise<MatchRecord> {
    const snap = buildScoreSnapshot(input.state);
    const res = await query<DbMatchRow>(
      `INSERT INTO matches (
        id, title, format, overs_per_innings,
        team_a, team_b, team_a_short, team_b_short,
        venue, status, current_innings,
        toss_winner, toss_decision, batting_team, bowling_team,
        last_seq, cycle_number, state, result_text, is_demo
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'bat',$13,$14,0,$15,$16::jsonb,$17,$18)
      RETURNING *`,
      [
        input.id,
        input.title,
        input.format,
        input.oversPerInnings,
        input.teamA,
        input.teamB,
        input.teamAShort,
        input.teamBShort,
        input.venue,
        input.state.status,
        input.state.currentInnings,
        input.teamA,
        snap.battingTeam,
        snap.bowlingTeam,
        input.state.cycleNumber,
        JSON.stringify(input.state),
        input.state.resultText,
        Boolean(input.isDemo),
      ]
    );
    return mapMatchRow(res.rows[0]);
  }

  async getBallsSince(matchId: string, sinceSeq: number, limit = 500): Promise<BallRecord[]> {
    const res = await query<DbBallRow>(
      `SELECT *
       FROM balls
       WHERE match_id = $1 AND seq > $2
       ORDER BY seq ASC
       LIMIT $3`,
      [matchId, sinceSeq, limit]
    );
    return res.rows.map(mapBallRow);
  }

  async getCycleBalls(
    matchId: string,
    cycleNumber: number,
    innings?: 1 | 2
  ): Promise<BallRecord[]> {
    if (innings) {
      const res = await query<DbBallRow>(
        `SELECT *
         FROM balls
         WHERE match_id = $1 AND cycle_number = $2 AND innings = $3
         ORDER BY seq ASC`,
        [matchId, cycleNumber, innings]
      );
      return res.rows.map(mapBallRow);
    }

    const res = await query<DbBallRow>(
      `SELECT *
       FROM balls
       WHERE match_id = $1 AND cycle_number = $2
       ORDER BY seq ASC`,
      [matchId, cycleNumber]
    );
    return res.rows.map(mapBallRow);
  }

  async getOverRuns(
    matchId: string,
    cycleNumber: number,
    innings: 1 | 2,
    overNumber: number
  ): Promise<number> {
    const res = await query<{ total: string | number | null }>(
      `SELECT COALESCE(SUM(total_runs), 0) AS total
       FROM balls
       WHERE match_id = $1 AND cycle_number = $2 AND innings = $3 AND over_number = $4`,
      [matchId, cycleNumber, innings, overNumber]
    );
    return Number(res.rows[0]?.total ?? 0);
  }

  async recordBall(
    matchId: string,
    nextState: MatchState,
    ball: Omit<BallRecord, "matchId" | "seq" | "createdAt">
  ): Promise<BallRecord> {
    return withTransaction(async (client) => {
      const matchRes = await client.query<{ last_seq: number }>(
        `SELECT last_seq FROM matches WHERE id = $1 FOR UPDATE`,
        [matchId]
      );
      if (matchRes.rowCount === 0) {
        throw new Error(`Match ${matchId} not found`);
      }

      const nextSeq = Number(matchRes.rows[0].last_seq) + 1;
      const snap = ball.scoreSnapshot;

      const ballRes = await client.query<DbBallRow>(
        `INSERT INTO balls (
          match_id, seq, cycle_number, innings, over_number, ball_in_over, display_over,
          batting_team, bowling_team, batter, non_striker, bowler,
          runs_off_bat, extras, extra_type, total_runs, is_legal,
          is_wicket, wicket_type, dismissed_batter, event_label, commentary, score_snapshot
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23::jsonb)
        RETURNING *`,
        [
          matchId,
          nextSeq,
          ball.cycleNumber,
          ball.innings,
          ball.overNumber,
          ball.ballInOver,
          ball.displayOver,
          ball.battingTeam,
          ball.bowlingTeam,
          ball.batter,
          ball.nonStriker,
          ball.bowler,
          ball.runsOffBat,
          ball.extras,
          ball.extraType,
          ball.totalRuns,
          ball.isLegal,
          ball.isWicket,
          ball.wicketType,
          ball.dismissedBatter,
          ball.eventLabel,
          ball.commentary,
          JSON.stringify(snap),
        ]
      );

      await client.query(
        `UPDATE matches
         SET last_seq = $2,
             status = $3,
             current_innings = $4,
             batting_team = $5,
             bowling_team = $6,
             cycle_number = $7,
             format = $8,
             overs_per_innings = $9,
             state = $10::jsonb,
             result_text = $11,
             updated_at = NOW()
         WHERE id = $1`,
        [
          matchId,
          nextSeq,
          nextState.status,
          nextState.currentInnings,
          snap.battingTeam,
          snap.bowlingTeam,
          nextState.cycleNumber,
          nextState.format,
          nextState.oversPerInnings,
          JSON.stringify(nextState),
          nextState.resultText,
        ]
      );

      return mapBallRow(ballRes.rows[0]);
    });
  }

  async updateBallCommentary(
    matchId: string,
    seq: number,
    commentary: string
  ): Promise<void> {
    await query(
      `UPDATE balls SET commentary = $3 WHERE match_id = $1 AND seq = $2`,
      [matchId, seq, commentary]
    );
  }

  async updateMatchState(matchId: string, nextState: MatchState): Promise<MatchRecord> {
    const snap = buildScoreSnapshot(nextState);
    const res = await query<DbMatchRow>(
      `UPDATE matches
       SET status = $2,
           current_innings = $3,
           batting_team = $4,
           bowling_team = $5,
           cycle_number = $6,
           format = $7,
           overs_per_innings = $8,
           state = $9::jsonb,
           result_text = $10,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        matchId,
        nextState.status,
        nextState.currentInnings,
        snap.battingTeam,
        snap.bowlingTeam,
        nextState.cycleNumber,
        nextState.format,
        nextState.oversPerInnings,
        JSON.stringify(nextState),
        nextState.resultText,
      ]
    );
    if (!res.rows[0]) {
      throw new Error(`Match ${matchId} not found`);
    }
    return mapMatchRow(res.rows[0]);
  }
}
