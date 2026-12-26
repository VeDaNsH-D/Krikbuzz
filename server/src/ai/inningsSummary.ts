import type { BatterStats, BowlerStats, MatchRecord } from "../cricket/types.js";
import type { LlmClient } from "./llmClient.js";

export interface GeneratedInningsSummary {
  team: string;
  summary: string;
  highlights: [string, string, string];
  stats: Record<string, unknown>;
  source: "gemini" | "groq" | "fallback";
}

function buildFallbackSummary(stats: {
  innings: 1 | 2;
  team: string;
  opponent: string;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
  extras: number;
  topBatter: BatterStats | null;
  topBowler: BowlerStats | null;
  bestOver: { over: number; runs: number } | null;
}): { summary: string; highlights: [string, string, string] } {
  const summary = `${stats.team} finished innings ${stats.innings} at ${stats.runs}/${stats.wickets} in ${stats.overs} overs (RR ${stats.runRate}) against ${stats.opponent}.`;

  const h1 = stats.topBatter
    ? `${stats.topBatter.name} top-scored with ${stats.topBatter.runs} off ${stats.topBatter.balls} balls (${stats.topBatter.fours} fours, ${stats.topBatter.sixes} sixes).`
    : `${stats.team} posted ${stats.runs} runs on the board.`;

  const h2 = stats.topBowler
    ? `${stats.topBowler.name} led the attack with ${stats.topBowler.wickets}/${stats.topBowler.runsConceded} in ${stats.topBowler.overs} overs.`
    : `${stats.opponent} kept things moving with ${stats.wickets} wicket${stats.wickets === 1 ? "" : "s"} taken.`;

  const h3 = stats.bestOver
    ? `Biggest over was over ${stats.bestOver.over} yielding ${stats.bestOver.runs} runs (${stats.extras} total extras in the innings).`
    : `Extras accounted for ${stats.extras} run${stats.extras === 1 ? "" : "s"} across the innings.`;

  return { summary, highlights: [h1, h2, h3] };
}

export async function generateInningsSummary(
  match: MatchRecord,
  inningsNumber: 1 | 2,
  llm?: LlmClient
): Promise<GeneratedInningsSummary | null> {
  const inn = inningsNumber === 2 ? match.state.innings[2] : match.state.innings[1];
  if (!inn) return null;

  const batters = Object.values(inn.batters).sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  const bowlers = Object.values(inn.bowlers).sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  );
  const overEntries = Object.entries(inn.overRuns).map(([k, v]) => ({
    over: Number(k),
    runs: v,
  }));
  const bestOver = overEntries.sort((a, b) => b.runs - a.runs)[0] ?? null;

  const statsPayload = {
    innings: inningsNumber,
    team: inn.battingTeam,
    opponent: inn.bowlingTeam,
    runs: inn.runs,
    wickets: inn.wickets,
    overs: inn.overs,
    runRate: inn.runRate,
    extras: inn.extras.total,
    topBatter: batters[0] ?? null,
    topBowler: bowlers[0] ?? null,
    bestOver,
    fallOfWicketsCount: inn.fallOfWickets.length,
  };

  const fallback = buildFallbackSummary(statsPayload);

  if (llm && llm.isConfigured()) {
    const res = await llm.generate(
      `INNINGS_STATS:\n${JSON.stringify(statsPayload)}\n\nRespond ONLY with JSON: {"summary": "1 concise sentence", "highlights": ["h1", "h2", "h3"]}`,
      {
        system:
          "Write a concise cricket innings summary and EXACTLY 3 highlights using ONLY the numbers and names inside INNINGS_STATS. Do not invent any statistics.",
        temperature: 0.2,
        maxTokens: 220,
        timeoutMs: 5000,
        jsonMode: true,
      }
    );

    if (res?.text) {
      try {
        const parsed = JSON.parse(res.text) as {
          summary?: string;
          highlights?: unknown[];
        };
        const highlights = Array.isArray(parsed.highlights)
          ? parsed.highlights.filter((h): h is string => typeof h === "string" && h.trim().length > 0)
          : [];
        if (parsed.summary?.trim() && highlights.length >= 3) {
          return {
            team: inn.battingTeam,
            summary: parsed.summary.trim(),
            highlights: [
              highlights[0].trim(),
              highlights[1].trim(),
              highlights[2].trim(),
            ],
            stats: statsPayload,
            source: res.provider,
          };
        }
      } catch {
        // Fall through to deterministic grounded summary
      }
    }
  }

  return {
    team: inn.battingTeam,
    summary: fallback.summary,
    highlights: fallback.highlights,
    stats: statsPayload,
    source: "fallback",
  };
}
