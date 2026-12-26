import { resolveFormat } from "./formats.js";
import { getTeamByNameOrShort } from "./teams.js";
import type {
  BallRecord,
  BatterStats,
  BowlerStats,
  DeliveryEvent,
  DeliveryOutcome,
  InningsState,
  MatchState,
  ScoreSnapshot,
  WicketType,
} from "./types.js";

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${completedOvers}.${balls}`;
}

export function computeRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return round2((runs * 6) / legalBalls);
}

export function computeStrikeRate(runs: number, balls: number): number {
  if (balls <= 0) return 0;
  return round2((runs * 100) / balls);
}

export function computeEconomy(runsConceded: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return round2((runsConceded * 6) / legalBalls);
}

function emptyBatter(name: string): BatterStats {
  return {
    name,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    isOut: false,
    dismissalText: null,
    strikeRate: 0,
  };
}

function emptyBowler(name: string): BowlerStats {
  return {
    name,
    legalBalls: 0,
    overs: "0.0",
    runsConceded: 0,
    wickets: 0,
    economy: 0,
    wides: 0,
    noBalls: 0,
  };
}

function createInningsState(input: {
  innings: 1 | 2;
  battingTeam: string;
  battingTeamShort: string;
  bowlingTeam: string;
  bowlingTeamShort: string;
  battingLineup: string[];
  bowlingLineup: string[];
}): InningsState {
  const striker = input.battingLineup[0];
  const nonStriker = input.battingLineup[1];
  const bowler = input.bowlingLineup[0];

  return {
    innings: input.innings,
    battingTeam: input.battingTeam,
    battingTeamShort: input.battingTeamShort,
    bowlingTeam: input.bowlingTeam,
    bowlingTeamShort: input.bowlingTeamShort,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: "0.0",
    runRate: 0,
    extras: {
      total: 0,
      wides: 0,
      noBalls: 0,
      byes: 0,
      legByes: 0,
    },
    batters: {
      [striker]: emptyBatter(striker),
      [nonStriker]: emptyBatter(nonStriker),
    },
    bowlers: {
      [bowler]: emptyBowler(bowler),
    },
    battingOrder: [striker, nonStriker],
    fallOfWickets: [],
    striker,
    nonStriker,
    currentBowler: bowler,
    nextBatterIndex: 2,
    currentOverBalls: [],
    overRuns: {},
    completed: false,
  };
}

export function createInitialMatchState(input: {
  format?: string;
  teamA: string;
  teamB: string;
  teamAShort?: string;
  teamBShort?: string;
  cycleNumber?: number;
  firstInningsTeam?: "teamA" | "teamB";
}): MatchState {
  const spec = resolveFormat(input.format);
  const teamAPreset = getTeamByNameOrShort(input.teamA);
  const teamBPreset = getTeamByNameOrShort(input.teamB);
  const firstInningsTeam = input.firstInningsTeam ?? "teamA";

  const batting = firstInningsTeam === "teamA"
    ? { name: input.teamA, short: input.teamAShort ?? teamAPreset.shortName, batters: teamAPreset.batters }
    : { name: input.teamB, short: input.teamBShort ?? teamBPreset.shortName, batters: teamBPreset.batters };

  const bowling = firstInningsTeam === "teamA"
    ? { name: input.teamB, short: input.teamBShort ?? teamBPreset.shortName, bowlers: teamBPreset.bowlers }
    : { name: input.teamA, short: input.teamAShort ?? teamAPreset.shortName, bowlers: teamAPreset.bowlers };

  return {
    format: spec.id,
    oversPerInnings: spec.oversPerInnings,
    maxWickets: spec.maxWickets,
    status: "live",
    cycleNumber: input.cycleNumber ?? 1,
    currentInnings: 1,
    target: null,
    resultText: null,
    winningTeam: null,
    innings: {
      1: createInningsState({
        innings: 1,
        battingTeam: batting.name,
        battingTeamShort: batting.short,
        bowlingTeam: bowling.name,
        bowlingTeamShort: bowling.short,
        battingLineup: batting.batters,
        bowlingLineup: bowling.bowlers,
      }),
      2: null,
    },
    battingLineups: {
      teamA: [...teamAPreset.batters],
      teamB: [...teamBPreset.batters],
    },
    bowlingLineups: {
      teamA: [...teamAPreset.bowlers],
      teamB: [...teamBPreset.bowlers],
    },
    firstInningsTeam,
  };
}

export function getActiveInnings(state: MatchState): InningsState {
  if (state.currentInnings === 2 && state.innings[2]) {
    return state.innings[2];
  }
  return state.innings[1];
}

export function buildScoreSnapshot(state: MatchState): ScoreSnapshot {
  const inn = getActiveInnings(state);
  const strikerStats = inn.batters[inn.striker] ?? emptyBatter(inn.striker);
  const nonStrikerStats = inn.batters[inn.nonStriker] ?? emptyBatter(inn.nonStriker);
  const bowlerStats = inn.bowlers[inn.currentBowler] ?? emptyBowler(inn.currentBowler);

  const totalBallsInInnings = state.oversPerInnings * 6;
  const ballsRemaining = Math.max(0, totalBallsInInnings - inn.legalBalls);
  const requiredRunRate =
    state.currentInnings === 2 && state.target !== null
      ? ballsRemaining > 0
        ? round2((Math.max(0, state.target - inn.runs) * 6) / ballsRemaining)
        : 0
      : null;

  return {
    innings: inn.innings,
    battingTeam: inn.battingTeam,
    battingTeamShort: inn.battingTeamShort,
    bowlingTeam: inn.bowlingTeam,
    bowlingTeamShort: inn.bowlingTeamShort,
    runs: inn.runs,
    wickets: inn.wickets,
    legalBalls: inn.legalBalls,
    overs: inn.overs,
    runRate: inn.runRate,
    target: state.target,
    requiredRunRate,
    ballsRemaining,
    striker: {
      name: strikerStats.name,
      runs: strikerStats.runs,
      balls: strikerStats.balls,
      fours: strikerStats.fours,
      sixes: strikerStats.sixes,
    },
    nonStriker: {
      name: nonStrikerStats.name,
      runs: nonStrikerStats.runs,
      balls: nonStrikerStats.balls,
      fours: nonStrikerStats.fours,
      sixes: nonStrikerStats.sixes,
    },
    bowler: {
      name: bowlerStats.name,
      overs: bowlerStats.overs,
      runs: bowlerStats.runsConceded,
      wickets: bowlerStats.wickets,
      economy: bowlerStats.economy,
    },
    currentOverBalls: [...inn.currentOverBalls],
    status: state.status,
    resultText: state.resultText,
    cycleNumber: state.cycleNumber,
  };
}

function formatDismissal(wicketType: WicketType, bowler: string): string {
  switch (wicketType) {
    case "bowled":
      return `b ${bowler}`;
    case "caught":
      return `c field b ${bowler}`;
    case "lbw":
      return `lbw b ${bowler}`;
    case "stumped":
      return `st keeper b ${bowler}`;
    case "run out":
      return "run out";
  }
}

function buildEventLabel(input: {
  runsOffBat: number;
  extraType: DeliveryEvent["extraType"];
  extras: number;
  isWicket: boolean;
}): string {
  if (input.isWicket) {
    if (input.extraType === "noball") return "Nb+W";
    if (input.extraType === "wide") return "Wd+W";
    return "W";
  }
  if (input.extraType === "wide") {
    return input.extras > 1 ? `${input.extras}Wd` : "Wd";
  }
  if (input.extraType === "noball") {
    const total = input.runsOffBat + input.extras;
    return total > 1 ? `${total}Nb` : "Nb";
  }
  if (input.extraType === "bye") {
    return `${input.extras}b`;
  }
  if (input.extraType === "legbye") {
    return `${input.extras}lb`;
  }
  return String(input.runsOffBat);
}

function pickNextBowler(
  lineup: string[],
  currentBowler: string,
  overNumberJustFinished: number
): string {
  if (lineup.length <= 1) return currentBowler;
  const idx = overNumberJustFinished % lineup.length;
  const candidate = lineup[idx];
  if (candidate !== currentBowler) return candidate;
  return lineup[(idx + 1) % lineup.length];
}

export function startSecondInnings(state: MatchState): MatchState {
  if (state.innings[2]) return state;
  const cloned = structuredClone(state) as MatchState;
  const inn1 = cloned.innings[1];
  const team2Side = cloned.firstInningsTeam === "teamA" ? "teamB" : "teamA";
  const team1Side = cloned.firstInningsTeam;

  cloned.innings[2] = createInningsState({
    innings: 2,
    battingTeam: inn1.bowlingTeam,
    battingTeamShort: inn1.bowlingTeamShort,
    bowlingTeam: inn1.battingTeam,
    bowlingTeamShort: inn1.battingTeamShort,
    battingLineup: cloned.battingLineups[team2Side],
    bowlingLineup: cloned.bowlingLineups[team1Side],
  });
  cloned.currentInnings = 2;
  cloned.status = "live";
  return cloned;
}

export function applyDelivery(
  currentState: MatchState,
  rawEvent: DeliveryEvent
): DeliveryOutcome {
  let state = structuredClone(currentState) as MatchState;

  if (state.status === "innings_break" && !state.innings[2]) {
    state = startSecondInnings(state);
  }
  if (state.status === "completed") {
    throw new Error("Cannot apply delivery to a completed match");
  }

  const inn = getActiveInnings(state);
  const battingSide =
    state.currentInnings === 1
      ? state.firstInningsTeam
      : state.firstInningsTeam === "teamA"
        ? "teamB"
        : "teamA";
  const bowlingSide = battingSide === "teamA" ? "teamB" : "teamA";
  const battingLineup = state.battingLineups[battingSide];
  const bowlingLineup = state.bowlingLineups[bowlingSide];

  const extraType = rawEvent.extraType ?? null;
  const isLegal = extraType !== "wide" && extraType !== "noball";
  const runsOffBat =
    extraType === "wide" || extraType === "bye" || extraType === "legbye"
      ? 0
      : Math.max(0, rawEvent.runsOffBat ?? 0);

  let extras = 0;
  if (extraType === "wide") {
    extras = Math.max(1, rawEvent.extraRuns ?? 1);
  } else if (extraType === "noball") {
    extras = Math.max(1, rawEvent.extraRuns ?? 1);
  } else if (extraType === "bye" || extraType === "legbye") {
    extras = Math.max(1, rawEvent.extraRuns ?? 1);
  }

  const totalRuns = runsOffBat + extras;
  const isWicket = Boolean(rawEvent.isWicket);
  const wicketType: WicketType | null = isWicket
    ? rawEvent.wicketType ?? "caught"
    : null;

  // Capture ball position before updating counters
  const overNumber = Math.floor(inn.legalBalls / 6) + 1; // 1-indexed
  const nextLegalBalls = isLegal ? inn.legalBalls + 1 : inn.legalBalls;
  const ballInOver = isLegal ? ((nextLegalBalls - 1) % 6) + 1 : inn.legalBalls % 6;
  const displayOver = isLegal
    ? formatOvers(nextLegalBalls)
    : `${Math.floor(inn.legalBalls / 6)}.${inn.legalBalls % 6}`;

  const strikerName = inn.striker;
  const nonStrikerName = inn.nonStriker;
  const bowlerName = inn.currentBowler;

  const striker = (inn.batters[strikerName] ??= emptyBatter(strikerName));
  const bowler = (inn.bowlers[bowlerName] ??= emptyBowler(bowlerName));

  // Reset displayed over pills if starting a brand-new over
  if (inn.legalBalls % 6 === 0 && inn.currentOverBalls.length > 0) {
    // Only reset if the previous over ended cleanly
    const lastOverFinished = inn.currentOverBalls.filter(
      (l) => !l.includes("Wd") && !l.includes("Nb")
    ).length >= 6;
    if (lastOverFinished) {
      inn.currentOverBalls = [];
    }
  }

  // Update team score and extras
  inn.runs += totalRuns;
  inn.extras.total += extras;
  if (extraType === "wide") inn.extras.wides += extras;
  if (extraType === "noball") inn.extras.noBalls += extras;
  if (extraType === "bye") inn.extras.byes += extras;
  if (extraType === "legbye") inn.extras.legByes += extras;

  inn.overRuns[overNumber] = (inn.overRuns[overNumber] ?? 0) + totalRuns;

  // Update batter stats (wides do not count as a ball faced)
  if (extraType !== "wide") {
    striker.balls += 1;
  }
  striker.runs += runsOffBat;
  if (runsOffBat === 4) striker.fours += 1;
  if (runsOffBat === 6) striker.sixes += 1;
  striker.strikeRate = computeStrikeRate(striker.runs, striker.balls);

  // Update bowler stats (byes/leg-byes are NOT conceded by the bowler)
  if (isLegal) {
    bowler.legalBalls += 1;
    bowler.overs = formatOvers(bowler.legalBalls);
  }
  if (extraType !== "bye" && extraType !== "legbye") {
    bowler.runsConceded += totalRuns;
  }
  if (extraType === "wide") bowler.wides += 1;
  if (extraType === "noball") bowler.noBalls += 1;
  bowler.economy = computeEconomy(bowler.runsConceded, bowler.legalBalls);

  // Update innings legal ball & run rate
  inn.legalBalls = nextLegalBalls;
  inn.overs = formatOvers(inn.legalBalls);
  inn.runRate = computeRunRate(inn.runs, inn.legalBalls);

  const eventLabel = buildEventLabel({ runsOffBat, extraType, extras, isWicket });
  inn.currentOverBalls.push(eventLabel);

  // Handle wickets
  let dismissedBatter: string | null = null;
  if (isWicket && wicketType) {
    dismissedBatter =
      rawEvent.dismissedBatter === "non_striker" ? nonStrikerName : strikerName;
    const outStats = (inn.batters[dismissedBatter] ??= emptyBatter(dismissedBatter));
    outStats.isOut = true;
    const dismissalText = formatDismissal(wicketType, bowlerName);
    outStats.dismissalText = dismissalText;

    inn.wickets += 1;
    if (wicketType !== "run out") {
      bowler.wickets += 1;
    }

    inn.fallOfWickets.push({
      wicketNumber: inn.wickets,
      batter: dismissedBatter,
      runs: inn.runs,
      overs: inn.overs,
      dismissalText,
    });

    // Bring next batter if innings isn't all out
    if (inn.wickets < state.maxWickets && inn.nextBatterIndex < battingLineup.length) {
      const nextBatter = battingLineup[inn.nextBatterIndex];
      inn.nextBatterIndex += 1;
      inn.batters[nextBatter] = emptyBatter(nextBatter);
      inn.battingOrder.push(nextBatter);
      if (dismissedBatter === inn.striker) {
        inn.striker = nextBatter;
      } else {
        inn.nonStriker = nextBatter;
      }
    }
  }

  // Rotate strike on odd completed runs (batter runs or bye/legbye runs, or wide extra run beyond 1)
  const runningRuns =
    extraType === "wide"
      ? extras - 1
      : extraType === "noball"
        ? runsOffBat + (extras - 1)
        : totalRuns;
  if (runningRuns % 2 === 1) {
    [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
  }

  const overCompleted = isLegal && inn.legalBalls > 0 && inn.legalBalls % 6 === 0;
  const completedOverNumber = overCompleted ? overNumber : null;
  const completedOverRuns = overCompleted ? (inn.overRuns[overNumber] ?? 0) : null;

  if (overCompleted) {
    // Rotate strike at end of over
    [inn.striker, inn.nonStriker] = [inn.nonStriker, inn.striker];
    const nextBowler = pickNextBowler(bowlingLineup, bowlerName, overNumber);
    inn.currentBowler = nextBowler;
    inn.bowlers[nextBowler] ??= emptyBowler(nextBowler);
  }

  // Check innings & match completion
  const totalBallsInInnings = state.oversPerInnings * 6;
  const allOut = inn.wickets >= state.maxWickets;
  const oversComplete = inn.legalBalls >= totalBallsInInnings;
  const targetChased =
    state.currentInnings === 2 && state.target !== null && inn.runs >= state.target;

  let inningsEnded = false;
  let endedInningsNumber: (1 | 2) | null = null;
  let matchEnded = false;

  if (allOut || oversComplete || targetChased) {
    inn.completed = true;
    inningsEnded = true;
    endedInningsNumber = inn.innings;

    if (state.currentInnings === 1) {
      state.target = inn.runs + 1;
      state.status = "innings_break";
    } else {
      state.status = "completed";
      matchEnded = true;
      const inn1 = state.innings[1];
      if (inn.runs > inn1.runs) {
        const wicketsLeft = state.maxWickets - inn.wickets;
        const ballsLeft = Math.max(0, totalBallsInInnings - inn.legalBalls);
        state.winningTeam = inn.battingTeam;
        state.resultText = `${inn.battingTeam} won by ${wicketsLeft} wicket${
          wicketsLeft === 1 ? "" : "s"
        } (${ballsLeft} ball${ballsLeft === 1 ? "" : "s"} left)`;
      } else if (inn1.runs > inn.runs) {
        const margin = inn1.runs - inn.runs;
        state.winningTeam = inn1.battingTeam;
        state.resultText = `${inn1.battingTeam} won by ${margin} run${
          margin === 1 ? "" : "s"
        }`;
      } else {
        state.winningTeam = null;
        state.resultText = "Match tied!";
      }
    }
  }

  const scoreSnapshot = buildScoreSnapshot(state);

  return {
    nextState: state,
    ball: {
      cycleNumber: state.cycleNumber,
      innings: inn.innings,
      overNumber,
      ballInOver,
      displayOver,
      battingTeam: inn.battingTeam,
      bowlingTeam: inn.bowlingTeam,
      batter: strikerName,
      nonStriker: nonStrikerName,
      bowler: bowlerName,
      runsOffBat,
      extras,
      extraType,
      totalRuns,
      isLegal,
      isWicket,
      wicketType,
      dismissedBatter,
      eventLabel,
      commentary: null,
      scoreSnapshot,
    },
    overCompleted,
    completedOverNumber,
    completedOverRuns,
    inningsEnded,
    endedInningsNumber,
    matchEnded,
  };
}

export function computeScoreSummaryFromBalls(balls: Pick<
  BallRecord,
  "innings" | "runsOffBat" | "extras" | "extraType" | "totalRuns" | "isLegal" | "isWicket"
>[]): {
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: number;
} {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let extras = 0;

  for (const b of balls) {
    runs += b.totalRuns;
    extras += b.extras;
    if (b.isLegal) legalBalls += 1;
    if (b.isWicket) wickets += 1;
  }

  return {
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: computeRunRate(runs, legalBalls),
    extras,
  };
}
