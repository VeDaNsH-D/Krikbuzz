export type UserRole = "fan" | "admin";

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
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
  status: "scheduled" | "live" | "innings_break" | "completed";
  resultText: string | null;
  cycleNumber: number;
}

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
  extras: {
    total: number;
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  batters: Record<string, BatterStats>;
  bowlers: Record<string, BowlerStats>;
  battingOrder: string[];
  fallOfWickets: Array<{
    wicketNumber: number;
    batter: string;
    runs: number;
    overs: string;
    dismissalText: string;
  }>;
  striker: string;
  nonStriker: string;
  currentBowler: string;
  overRuns: Record<number, number>;
  completed: boolean;
}

export interface FullMatchState {
  format: string;
  oversPerInnings: number;
  maxWickets: number;
  status: "scheduled" | "live" | "innings_break" | "completed";
  cycleNumber: number;
  currentInnings: 1 | 2;
  target: number | null;
  resultText: string | null;
  winningTeam: string | null;
  innings: {
    1: InningsState;
    2: InningsState | null;
  };
}

export interface MatchDetail extends MatchSummary {
  state: FullMatchState;
}

export interface MatchSummary {
  id: string;
  title: string;
  format: string;
  oversPerInnings: number;
  teamA: string;
  teamB: string;
  teamAShort: string;
  teamBShort: string;
  venue: string;
  status: "scheduled" | "live" | "innings_break" | "completed";
  currentInnings: 1 | 2;
  lastSeq: number;
  cycleNumber: number;
  resultText: string | null;
  isDemo: boolean;
  scorecard: ScoreSnapshot;
  updatedAt: string;
}

export interface BallRecord {
  matchId: string;
  seq: number;
  cycleNumber: number;
  innings: 1 | 2;
  overNumber: number;
  ballInOver: number;
  displayOver: string;
  battingTeam: string;
  bowlingTeam: string;
  batter: string;
  nonStriker: string;
  bowler: string;
  runsOffBat: number;
  extras: number;
  extraType: "wide" | "noball" | "bye" | "legbye" | null;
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

export type RunsBucket = "0-5" | "6-10" | "11+";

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

export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  text: string;
  createdAt: string;
}

export interface InningsSummary {
  id: string;
  matchId: string;
  cycleNumber: number;
  innings: 1 | 2;
  team: string;
  summary: string;
  highlights: string[];
  createdAt: string;
}

export interface SimulatorConfig {
  running: boolean;
  intervalMs: number;
  mode: "balanced" | "batting_paradise" | "bowling_minefield" | "thriller";
  autoLoop: boolean;
}

export interface MetaOptions {
  formats: Array<{ id: string; label: string; oversPerInnings: number; description: string }>;
  teams: Array<{ id: string; name: string; shortName: string }>;
  venues: string[];
  modes: Array<{ id: SimulatorConfig["mode"]; label: string; description: string }>;
}

export interface NewsArticle {
  id: string;
  title: string;
  url: string;
  description: string;
  imageUrl: string | null;
  source: string;
  publishedAt: string;
  tag?: string;
}

export interface CricketVideo {
  id: string;
  videoId: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  channel: string;
  publishedAt: string;
}

export interface NewsHubPayload {
  digest: string;
  featured: NewsArticle | null;
  trending: NewsArticle[];
  latest: NewsArticle[];
  videos: CricketVideo[];
  updatedAt: string;
  nextRefreshAt?: string;
  aiSource: "gemini" | "groq" | "fallback";
}

export type PlayerFormat = "ODI" | "T20I" | "Test";

export interface FormatStatLine {
  matches: number;
  runs: number;
  average: number;
  strikeRate: number;
  hundreds: number;
  fifties: number;
  highestScore: string;
  wickets: number;
  economy: number;
  bowlingAverage: number;
  fiveWickets: number;
  fourWickets: number;
  bestBowling: string;
}

export interface PlayerProfile {
  slug: string;
  name: string;
  teamShort: "IND" | "AUS" | "ENG" | "SA" | "NZ" | "PAK" | "SL";
  nationality: string;
  dob: string;
  role: "Batter" | "Bowler" | "All-rounder" | "WK-Batter";
  battingStyle: string;
  bowlingStyle: string;
  jerseyNumber: number;
  tags: string[];
  franchise: string;
  primaryMode: "batting" | "bowling";
  stats: Record<PlayerFormat, FormatStatLine>;
  allFormats: FormatStatLine;
  recentForm: Array<{ label: string; value: number }>;
  photoUrl?: string | null;
}
