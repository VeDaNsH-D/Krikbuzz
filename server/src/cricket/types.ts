import type { MatchFormat } from "./formats.js";

export type ExtraType = "wide" | "noball" | "bye" | "legbye";
export type WicketType = "bowled" | "caught" | "lbw" | "run out" | "stumped";
export type MatchStatus = "scheduled" | "live" | "innings_break" | "completed";

export interface BatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissalText: string | null;
  strikeRate: number;
}

export interface BowlerStats {
  name: string;
  legalBalls: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
}

export interface ExtrasBreakdown {
  total: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  batter: string;
  runs: number;
  overs: string;
  dismissalText: string;
}

export interface InningsState {
  innings: 1 | 2;
  battingTeam: string;
  battingTeamShort: string;
  bowlingTeam: string;
  bowlingTeamShort: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: ExtrasBreakdown;
  batters: Record<string, BatterStats>;
  bowlers: Record<string, BowlerStats>;
  battingOrder: string[];
  fallOfWickets: FallOfWicket[];
  striker: string;
  nonStriker: string;
  currentBowler: string;
  nextBatterIndex: number;
  currentOverBalls: string[];
  overRuns: Record<number, number>;
  completed: boolean;
}

export interface ScoreSnapshot {
  innings: 1 | 2;
  battingTeam: string;
  battingTeamShort: string;
  bowlingTeam: string;
  bowlingTeamShort: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  target: number | null;
  requiredRunRate: number | null;
  ballsRemaining: number;
  striker: { name: string; runs: number; balls: number; fours: number; sixes: number };
  nonStriker: { name: string; runs: number; balls: number; fours: number; sixes: number };
  bowler: { name: string; overs: string; runs: number; wickets: number; economy: number };
  currentOverBalls: string[];
  status: MatchStatus;
  resultText: string | null;
  cycleNumber: number;
}

export interface MatchState {
  format: MatchFormat;
  oversPerInnings: number;
  maxWickets: number;
  status: MatchStatus;
  cycleNumber: number;
  currentInnings: 1 | 2;
  target: number | null;
  resultText: string | null;
  winningTeam: string | null;
  innings: {
    1: InningsState;
    2: InningsState | null;
  };
  battingLineups: {
    teamA: string[];
    teamB: string[];
  };
  bowlingLineups: {
    teamA: string[];
    teamB: string[];
  };
  firstInningsTeam: "teamA" | "teamB";
}

export interface DeliveryEvent {
  runsOffBat?: number;
  extraType?: ExtraType | null;
  extraRuns?: number;
  isWicket?: boolean;
  wicketType?: WicketType | null;
  dismissedBatter?: "striker" | "non_striker";
}

export interface BallRecord {
  matchId: string;
  seq: number;
  cycleNumber: number;
  innings: 1 | 2;
  overNumber: number; // 1-indexed over (1 = balls 0.1..0.6)
  ballInOver: number; // 1..6 for legal balls (or current count for illegal)
  displayOver: string; // e.g. "0.1", "1.6"
  battingTeam: string;
  bowlingTeam: string;
  batter: string;
  nonStriker: string;
  bowler: string;
  runsOffBat: number;
  extras: number;
  extraType: ExtraType | null;
  totalRuns: number;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string | null;
  dismissedBatter: string | null;
  eventLabel: string;
  commentary: string | null;
  scoreSnapshot: ScoreSnapshot;
  createdAt: string;
}

export interface MatchRecord {
  id: string;
  title: string;
  format: MatchFormat;
  oversPerInnings: number;
  teamA: string;
  teamB: string;
  teamAShort: string;
  teamBShort: string;
  venue: string;
  status: MatchStatus;
  currentInnings: 1 | 2;
  tossWinner: string | null;
  tossDecision: string | null;
  battingTeam: string | null;
  bowlingTeam: string | null;
  lastSeq: number;
  cycleNumber: number;
  state: MatchState;
  resultText: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryOutcome {
  nextState: MatchState;
  ball: Omit<BallRecord, "matchId" | "seq" | "createdAt">;
  overCompleted: boolean;
  completedOverNumber: number | null;
  completedOverRuns: number | null;
  inningsEnded: boolean;
  endedInningsNumber: (1 | 2) | null;
  matchEnded: boolean;
}
