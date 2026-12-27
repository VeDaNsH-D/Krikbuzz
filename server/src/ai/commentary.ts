import type { BallRecord } from "../cricket/types.js";
import type { LlmClient } from "./llmClient.js";

function cleanOneLine(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/^["']|["']$/g, "")
    .trim()
    .slice(0, 180);
}

export function buildFallbackCommentary(ball: BallRecord): string {
  const { batter, bowler, displayOver, eventLabel, runsOffBat, extraType, isWicket, wicketType, scoreSnapshot } =
    ball;
  const score = `${scoreSnapshot.battingTeamShort} ${scoreSnapshot.runs}/${scoreSnapshot.wickets}`;

  if (isWicket) {
    const how = wicketType ?? "out";
    return `${displayOver} ${bowler} to ${batter}, OUT (${how})! Big breakthrough, ${score}.`;
  }
  if (extraType === "wide") {
    return `${displayOver} ${bowler} to ${batter}, WIDE (${eventLabel}). Extra run conceded, ${score}.`;
  }
  if (extraType === "noball") {
    return runsOffBat > 0
      ? `${displayOver} ${bowler} to ${batter}, NO BALL and ${runsOffBat} off the bat! ${score}.`
      : `${displayOver} ${bowler} to ${batter}, NO BALL called for overstepping. ${score}.`;
  }
  if (extraType === "bye" || extraType === "legbye") {
    return `${displayOver} ${bowler} to ${batter}, ${ball.extras} ${extraType === "bye" ? "bye" : "leg-bye"}${ball.extras > 1 ? "s" : ""} taken. ${score}.`;
  }
  if (runsOffBat === 6) {
    return `${displayOver} ${bowler} to ${batter}, SIX! Cleanly launched over the ropes. ${score}.`;
  }
  if (runsOffBat === 4) {
    return `${displayOver} ${bowler} to ${batter}, FOUR! Punched firmly to the boundary. ${score}.`;
  }
  if (runsOffBat === 0) {
    return `${displayOver} ${bowler} to ${batter}, dot ball. Tight line keeps the pressure on, ${score}.`;
  }
  return `${displayOver} ${bowler} to ${batter}, ${runsOffBat} run${runsOffBat > 1 ? "s" : ""}. Rotates the strike, ${score}.`;
}

const lastRoutineLlmCallByMatch = new Map<string, number>();
const ROUTINE_LLM_INTERVAL_MS = 10_000;

function isHighDramaBall(ball: BallRecord): boolean {
  return (
    ball.isWicket ||
    ball.runsOffBat === 4 ||
    ball.runsOffBat === 6 ||
    ball.extraType === "noball" ||
    (ball.isLegal && ball.ballInOver === 6)
  );
}

export async function generateBallCommentary(
  ball: BallRecord,
  llm?: LlmClient
): Promise<{ commentary: string; source: "gemini" | "groq" | "fallback" }> {
  const highDrama = isHighDramaBall(ball);
  const now = Date.now();
  const lastRoutine = lastRoutineLlmCallByMatch.get(ball.matchId) ?? 0;
  const shouldCallLlm =
    Boolean(llm && llm.isConfigured()) &&
    (highDrama || now - lastRoutine >= ROUTINE_LLM_INTERVAL_MS);

  if (shouldCallLlm && llm) {
    if (!highDrama) {
      lastRoutineLlmCallByMatch.set(ball.matchId, now);
    }
    const factPayload = {
      over: ball.displayOver,
      innings: ball.innings,
      bowler: ball.bowler,
      batter: ball.batter,
      event: ball.eventLabel,
      runsOffBat: ball.runsOffBat,
      extras: ball.extras,
      extraType: ball.extraType,
      totalRunsOnBall: ball.totalRuns,
      isWicket: ball.isWicket,
      wicketType: ball.wicketType,
      dismissedBatter: ball.dismissedBatter,
      scoreAfterBall: `${ball.scoreSnapshot.battingTeam} ${ball.scoreSnapshot.runs}/${ball.scoreSnapshot.wickets} (${ball.scoreSnapshot.overs})`,
      target: ball.scoreSnapshot.target,
    };

    const res = await llm.generate(
      `Ball facts JSON:\n${JSON.stringify(factPayload)}\n\nWrite exactly ONE crisp cricket commentary sentence based ONLY on these facts.`,
      {
        system:
          "You are a live cricket commentator. Write exactly one vivid, punchy sentence (max 24 words). Use ONLY the names, event, and numbers inside the Ball facts JSON. Never invent shot types if uncertain, fielding positions, ball speed, weather, or historical stats. No markdown or quotes.",
        temperature: 0.4,
        maxTokens: 120,
        timeoutMs: 3500,
      }
    );

    if (res?.text) {
      const cleaned = cleanOneLine(res.text);
      if (cleaned.length >= 10) {
        return { commentary: cleaned, source: res.provider };
      }
    }
  }

  return {
    commentary: buildFallbackCommentary(ball),
    source: "fallback",
  };
}
