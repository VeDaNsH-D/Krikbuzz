import type { MatchRecord } from "../cricket/types.js";

export type RunsBucket = "0-5" | "6-10" | "11+";

const BUCKET_ORDER: RunsBucket[] = ["0-5", "6-10", "11+"];

export function runsToBucket(runs: number): RunsBucket {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function scorePrediction(predicted: RunsBucket, actualRuns: number): {
  actualBucket: RunsBucket;
  points: number;
} {
  const actualBucket = runsToBucket(actualRuns);
  const diff = Math.abs(
    BUCKET_ORDER.indexOf(predicted) - BUCKET_ORDER.indexOf(actualBucket)
  );
  const points = diff === 0 ? 10 : diff === 1 ? 3 : 0;
  return { actualBucket, points };
}

export function isOverLocked(
  match: MatchRecord,
  innings: 1 | 2,
  overNumber: number
): { locked: boolean; reason?: string } {
  if (match.state.status === "completed") {
    return { locked: true, reason: "This match has already ended." };
  }

  if (innings < match.state.currentInnings) {
    return { locked: true, reason: `Innings ${innings} is already complete.` };
  }

  if (innings === match.state.currentInnings && match.state.status === "innings_break") {
    return { locked: true, reason: `Innings ${innings} is already complete.` };
  }

  // Predicting a future innings (e.g. innings 2 while still in innings 1) is open
  if (innings > match.state.currentInnings) {
    return { locked: false };
  }

  const inn = innings === 2 ? match.state.innings[2] : match.state.innings[1];
  if (!inn) {
    return { locked: false };
  }

  const overStartLegalBalls = (overNumber - 1) * 6;

  // Already bowled at least one legal ball in this over (or passed it)
  if (inn.legalBalls > overStartLegalBalls) {
    return {
      locked: true,
      reason: `Over ${overNumber} has already started — predictions are locked.`,
    };
  }

  // Check if an illegal ball (wide/no-ball) was already bowled to start this exact over
  if (inn.legalBalls === overStartLegalBalls && inn.currentOverBalls.length > 0) {
    const completedLegalInDisplay = inn.currentOverBalls.filter(
      (label) => !label.includes("Wd") && !label.includes("Nb")
    ).length;
    if (completedLegalInDisplay < 6) {
      return {
        locked: true,
        reason: `Over ${overNumber} has already started — predictions are locked.`,
      };
    }
  }

  return { locked: false };
}

export function getNextOpenOver(match: MatchRecord): {
  innings: 1 | 2;
  over: number;
} | null {
  if (match.state.status === "completed") return null;

  if (match.state.status === "innings_break") {
    return { innings: 2, over: 1 };
  }

  const innings = match.state.currentInnings;
  const inn = innings === 2 ? match.state.innings[2] : match.state.innings[1];
  if (!inn) return { innings, over: 1 };

  const currentOverNumber = Math.floor(inn.legalBalls / 6) + 1;
  const hasBallInCurrentOver =
    inn.legalBalls % 6 !== 0 ||
    (inn.currentOverBalls.length > 0 &&
      inn.currentOverBalls.filter((l) => !l.includes("Wd") && !l.includes("Nb")).length < 6);

  const candidateOver = hasBallInCurrentOver ? currentOverNumber + 1 : currentOverNumber;
  if (candidateOver <= match.oversPerInnings) {
    return { innings, over: candidateOver };
  }

  if (innings === 1) {
    return { innings: 2, over: 1 };
  }
  return null;
}
