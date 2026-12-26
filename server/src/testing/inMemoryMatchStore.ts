import { buildScoreSnapshot } from "../cricket/engine.js";
import type { MatchFormat } from "../cricket/formats.js";
import type { MatchStore } from "../cricket/matchStore.js";
import type { BallRecord, MatchRecord, MatchState } from "../cricket/types.js";

export class InMemoryMatchStore implements MatchStore {
  private matches = new Map<string, MatchRecord>();
  private balls = new Map<string, BallRecord[]>();

  async listMatches(): Promise<MatchRecord[]> {
    return Array.from(this.matches.values());
  }

  async getMatchById(id: string): Promise<MatchRecord | null> {
    return this.matches.get(id) ?? null;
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
    const now = new Date().toISOString();
    const snap = buildScoreSnapshot(input.state);
    const record: MatchRecord = {
      id: input.id,
      title: input.title,
      format: input.format,
      oversPerInnings: input.oversPerInnings,
      teamA: input.teamA,
      teamB: input.teamB,
      teamAShort: input.teamAShort,
      teamBShort: input.teamBShort,
      venue: input.venue,
      status: input.state.status,
      currentInnings: input.state.currentInnings,
      tossWinner: input.teamA,
      tossDecision: "bat",
      battingTeam: snap.battingTeam,
      bowlingTeam: snap.bowlingTeam,
      lastSeq: 0,
      cycleNumber: input.state.cycleNumber,
      state: structuredClone(input.state),
      resultText: input.state.resultText,
      isDemo: Boolean(input.isDemo),
      createdAt: now,
      updatedAt: now,
    };
    this.matches.set(record.id, record);
    this.balls.set(record.id, []);
    return record;
  }

  async getBallsSince(matchId: string, sinceSeq: number, limit = 500): Promise<BallRecord[]> {
    return (this.balls.get(matchId) ?? [])
      .filter((b) => b.seq > sinceSeq)
      .sort((a, b) => a.seq - b.seq)
      .slice(0, limit);
  }

  async getCycleBalls(
    matchId: string,
    cycleNumber: number,
    innings?: 1 | 2
  ): Promise<BallRecord[]> {
    return (this.balls.get(matchId) ?? []).filter(
      (b) => b.cycleNumber === cycleNumber && (!innings || b.innings === innings)
    );
  }

  async getOverRuns(
    matchId: string,
    cycleNumber: number,
    innings: 1 | 2,
    overNumber: number
  ): Promise<number> {
    return (this.balls.get(matchId) ?? [])
      .filter(
        (b) =>
          b.cycleNumber === cycleNumber &&
          b.innings === innings &&
          b.overNumber === overNumber
      )
      .reduce((sum, b) => sum + b.totalRuns, 0);
  }

  async recordBall(
    matchId: string,
    nextState: MatchState,
    ball: Omit<BallRecord, "matchId" | "seq" | "createdAt">
  ): Promise<BallRecord> {
    const match = this.matches.get(matchId);
    if (!match) throw new Error(`Match ${matchId} not found`);
    const nextSeq = match.lastSeq + 1;
    const record: BallRecord = {
      ...ball,
      matchId,
      seq: nextSeq,
      createdAt: new Date().toISOString(),
    };
    const list = this.balls.get(matchId) ?? [];
    list.push(record);
    this.balls.set(matchId, list);

    const snap = buildScoreSnapshot(nextState);
    match.lastSeq = nextSeq;
    match.status = nextState.status;
    match.currentInnings = nextState.currentInnings;
    match.battingTeam = snap.battingTeam;
    match.bowlingTeam = snap.bowlingTeam;
    match.cycleNumber = nextState.cycleNumber;
    match.format = nextState.format;
    match.oversPerInnings = nextState.oversPerInnings;
    match.state = structuredClone(nextState);
    match.resultText = nextState.resultText;
    match.updatedAt = new Date().toISOString();
    return record;
  }

  async updateBallCommentary(
    matchId: string,
    seq: number,
    commentary: string
  ): Promise<void> {
    const list = this.balls.get(matchId) ?? [];
    const target = list.find((b) => b.seq === seq);
    if (target) target.commentary = commentary;
  }

  async updateMatchState(matchId: string, nextState: MatchState): Promise<MatchRecord> {
    const match = this.matches.get(matchId);
    if (!match) throw new Error(`Match ${matchId} not found`);
    const snap = buildScoreSnapshot(nextState);
    match.status = nextState.status;
    match.currentInnings = nextState.currentInnings;
    match.battingTeam = snap.battingTeam;
    match.bowlingTeam = snap.bowlingTeam;
    match.cycleNumber = nextState.cycleNumber;
    match.format = nextState.format;
    match.oversPerInnings = nextState.oversPerInnings;
    match.state = structuredClone(nextState);
    match.resultText = nextState.resultText;
    match.updatedAt = new Date().toISOString();
    return match;
  }
}
