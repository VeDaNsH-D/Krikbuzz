import { buildScoreSnapshot } from "../cricket/engine.js";
import type { BallRecord, BatterStats, BowlerStats, InningsState, MatchRecord } from "../cricket/types.js";
import type { LlmClient } from "./llmClient.js";

export interface GroundedFacts {
  matchId: string;
  title: string;
  format: string;
  oversPerInnings: number;
  venue: string;
  status: string;
  resultText: string | null;
  currentScore: {
    innings: 1 | 2;
    battingTeam: string;
    bowlingTeam: string;
    runs: number;
    wickets: number;
    overs: string;
    runRate: number;
    target: number | null;
    requiredRunRate: number | null;
    ballsRemaining: number;
  };
  inningsBreakdown: Array<{
    innings: 1 | 2;
    battingTeam: string;
    bowlingTeam: string;
    runs: number;
    wickets: number;
    overs: string;
    runRate: number;
    extras: InningsState["extras"];
    batters: BatterStats[];
    bowlers: BowlerStats[];
    fallOfWickets: InningsState["fallOfWickets"];
    overRuns: Record<number, number>;
  }>;
  topScorer: { name: string; team: string; runs: number; balls: number; fours: number; sixes: number; strikeRate: number } | null;
  topWicketTaker: { name: string; team: string; wickets: number; runsConceded: number; overs: string; economy: number } | null;
  mostSixes: { name: string; team: string; sixes: number } | null;
  mostFours: { name: string; team: string; fours: number } | null;
  totalBallsRecorded: number;
  lastFiveBalls: Array<{
    seq: number;
    over: string;
    batter: string;
    bowler: string;
    event: string;
    totalRuns: number;
    isWicket: boolean;
  }>;
}

const REFUSAL_TEXT =
  "I can only answer questions using this match's stored ball-by-ball data, and I don't have enough data to answer that.";

const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|rain|temperature|humidity|forecast|cloud|wind)\b/i,
  /\b(ticket|price|capacity|parking|broadcast|tv channel|umpire|referee|commentator name)\b/i,
  /\b(career|world cup|ipl history|head to head|last year|all-time|all time|ranking|age|salary|net worth|wife|injury|contract)\b/i,
  /\b(who will win|predict|guarantee|betting|odds|dream11|fantasy tip)\b/i,
  /\b(pitch speed|ball speed|km\/h|mph|swing angle|spin rpm|exit velocity)\b/i,
  /\b(president|prime minister|stock|bitcoin|recipe|movie|coding|capital of)\b/i,
];

function summarizeInnings(inn: InningsState) {
  return {
    innings: inn.innings,
    battingTeam: inn.battingTeam,
    bowlingTeam: inn.bowlingTeam,
    runs: inn.runs,
    wickets: inn.wickets,
    overs: inn.overs,
    runRate: inn.runRate,
    extras: inn.extras,
    batters: inn.battingOrder
      .map((name) => inn.batters[name])
      .filter((b): b is BatterStats => Boolean(b)),
    bowlers: Object.values(inn.bowlers),
    fallOfWickets: inn.fallOfWickets,
    overRuns: inn.overRuns,
  };
}

export function buildGroundedFacts(
  match: MatchRecord,
  cycleBalls: BallRecord[]
): GroundedFacts {
  const snap = buildScoreSnapshot(match.state);
  const inningsList = [match.state.innings[1]];
  if (match.state.innings[2]) inningsList.push(match.state.innings[2]);

  const inningsBreakdown = inningsList.map(summarizeInnings);

  let topScorer: GroundedFacts["topScorer"] = null;
  let topWicketTaker: GroundedFacts["topWicketTaker"] = null;
  let mostSixes: GroundedFacts["mostSixes"] = null;
  let mostFours: GroundedFacts["mostFours"] = null;

  for (const inn of inningsBreakdown) {
    for (const b of inn.batters) {
      if (
        !topScorer ||
        b.runs > topScorer.runs ||
        (b.runs === topScorer.runs && b.balls < topScorer.balls)
      ) {
        topScorer = {
          name: b.name,
          team: inn.battingTeam,
          runs: b.runs,
          balls: b.balls,
          fours: b.fours,
          sixes: b.sixes,
          strikeRate: b.strikeRate,
        };
      }
      if (b.sixes > 0 && (!mostSixes || b.sixes > mostSixes.sixes)) {
        mostSixes = { name: b.name, team: inn.battingTeam, sixes: b.sixes };
      }
      if (b.fours > 0 && (!mostFours || b.fours > mostFours.fours)) {
        mostFours = { name: b.name, team: inn.battingTeam, fours: b.fours };
      }
    }

    for (const bw of inn.bowlers) {
      if (
        bw.wickets > 0 &&
        (!topWicketTaker ||
          bw.wickets > topWicketTaker.wickets ||
          (bw.wickets === topWicketTaker.wickets &&
            bw.runsConceded < topWicketTaker.runsConceded))
      ) {
        topWicketTaker = {
          name: bw.name,
          team: inn.bowlingTeam,
          wickets: bw.wickets,
          runsConceded: bw.runsConceded,
          overs: bw.overs,
          economy: bw.economy,
        };
      }
    }
  }

  const lastFiveBalls = cycleBalls.slice(-5).map((b) => ({
    seq: b.seq,
    over: b.displayOver,
    batter: b.batter,
    bowler: b.bowler,
    event: b.eventLabel,
    totalRuns: b.totalRuns,
    isWicket: b.isWicket,
  }));

  return {
    matchId: match.id,
    title: match.title,
    format: match.format,
    oversPerInnings: match.oversPerInnings,
    venue: match.venue,
    status: match.state.status,
    resultText: match.state.resultText,
    currentScore: {
      innings: snap.innings,
      battingTeam: snap.battingTeam,
      bowlingTeam: snap.bowlingTeam,
      runs: snap.runs,
      wickets: snap.wickets,
      overs: snap.overs,
      runRate: snap.runRate,
      target: snap.target,
      requiredRunRate: snap.requiredRunRate,
      ballsRemaining: snap.ballsRemaining,
    },
    inningsBreakdown,
    topScorer,
    topWicketTaker,
    mostSixes,
    mostFours,
    totalBallsRecorded: cycleBalls.length,
    lastFiveBalls,
  };
}

function collectNumbers(obj: unknown, out: Set<string>): void {
  if (typeof obj === "number" && Number.isFinite(obj)) {
    out.add(String(obj));
    out.add(String(Math.round(obj)));
    if (!Number.isInteger(obj)) {
      out.add(obj.toFixed(1));
      out.add(obj.toFixed(2));
    }
    return;
  }
  if (typeof obj === "string") {
    const matches = obj.match(/\d+(?:\.\d+)?/g);
    if (matches) {
      for (const m of matches) {
        out.add(m);
        const n = Number(m);
        if (Number.isFinite(n)) {
          out.add(String(n));
        }
      }
    }
    return;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) collectNumbers(item, out);
    return;
  }
  if (obj && typeof obj === "object") {
    for (const val of Object.values(obj)) collectNumbers(val, out);
  }
}

export function verifyNumbersGrounded(answer: string, facts: GroundedFacts): boolean {
  const allowed = new Set<string>(["0", "1", "2", "3", "4", "5", "6"]);
  collectNumbers(facts, allowed);

  const tokens = answer.match(/\d+(?:\.\d+)?/g) ?? [];
  for (const token of tokens) {
    const num = Number(token);
    if (allowed.has(token) || allowed.has(String(num))) {
      continue;
    }
    return false;
  }
  return true;
}

export function answerFromFactsDeterministically(
  question: string,
  facts: GroundedFacts
): string {
  const q = question.toLowerCase();

  if (OUT_OF_SCOPE_PATTERNS.some((re) => re.test(question))) {
    return REFUSAL_TEXT;
  }

  if (/\b(top scorer|highest scorer|most runs|leading run)\b/.test(q)) {
    if (!facts.topScorer || facts.totalBallsRecorded === 0) {
      return "No runs have been recorded yet in this match cycle.";
    }
    const t = facts.topScorer;
    return `${t.name} (${t.team}) is the top scorer with ${t.runs} run${t.runs === 1 ? "" : "s"} off ${t.balls} ball${t.balls === 1 ? "" : "s"} (${t.fours} fours, ${t.sixes} sixes, SR ${t.strikeRate}).`;
  }

  if (/\b(most wickets|top wicket|best bowler|leading wicket|highest wicket)\b/.test(q)) {
    if (!facts.topWicketTaker) {
      return "No wickets have fallen yet in this match cycle.";
    }
    const w = facts.topWicketTaker;
    return `${w.name} (${w.team}) leads the bowling with ${w.wickets} wicket${w.wickets === 1 ? "" : "s"} for ${w.runsConceded} runs in ${w.overs} overs (econ ${w.economy}).`;
  }

  if (/\b(most sixes|highest sixes|who hit.*six)\b/.test(q)) {
    if (!facts.mostSixes) return "No sixes have been hit yet in this match cycle.";
    return `${facts.mostSixes.name} (${facts.mostSixes.team}) has hit the most sixes with ${facts.mostSixes.sixes}.`;
  }

  if (/\b(most fours|highest fours|who hit.*four)\b/.test(q)) {
    if (!facts.mostFours) return "No fours have been hit yet in this match cycle.";
    return `${facts.mostFours.name} (${facts.mostFours.team}) has hit the most fours with ${facts.mostFours.fours}.`;
  }

  if (/\b(score|scorecard|status|run rate|how many runs|target|need|required)\b/.test(q)) {
    const s = facts.currentScore;
    let msg = `${s.battingTeam} are ${s.runs}/${s.wickets} in ${s.overs} overs (RR ${s.runRate})`;
    if (s.target !== null) {
      const needed = Math.max(0, s.target - s.runs);
      msg += `, chasing ${s.target} (${needed} needed from ${s.ballsRemaining} balls, RRR ${s.requiredRunRate})`;
    }
    if (facts.resultText) {
      msg += `. Result: ${facts.resultText}`;
    }
    return `${msg}.`;
  }

  if (/\b(extra|wide|no.?ball|bye|leg.?bye)\b/.test(q)) {
    const inn = facts.inningsBreakdown[facts.inningsBreakdown.length - 1];
    const ex = inn.extras;
    return `${inn.battingTeam} have ${ex.total} extras (wides: ${ex.wides}, no-balls: ${ex.noBalls}, byes: ${ex.byes}, leg-byes: ${ex.legByes}).`;
  }

  if (/\b(last ball|latest ball|previous ball|recent ball)\b/.test(q)) {
    const last = facts.lastFiveBalls[facts.lastFiveBalls.length - 1];
    if (!last) return "No deliveries have been bowled yet in this match cycle.";
    return `Last ball (${last.over}): ${last.bowler} to ${last.batter} — ${last.event} (${last.totalRuns} run${last.totalRuns === 1 ? "" : "s"}).`;
  }

  if (/\b(result|who won|winner|match over)\b/.test(q)) {
    return facts.resultText
      ? facts.resultText
      : `The match is still ${facts.status.replace("_", " ")}: ${facts.currentScore.battingTeam} ${facts.currentScore.runs}/${facts.currentScore.wickets} (${facts.currentScore.overs}).`;
  }

  if (/\b(venue|stadium|where)\b/.test(q)) {
    return `This match is being played at ${facts.venue}.`;
  }

  // Specific player lookup inside stored data
  for (const inn of facts.inningsBreakdown) {
    for (const b of inn.batters) {
      const last = b.name.split(" ").pop()?.toLowerCase() ?? "";
      if (q.includes(b.name.toLowerCase()) || (last.length >= 4 && q.includes(last))) {
        const bw = inn.bowlers.find((x) => x.name === b.name);
        let text = `${b.name}: ${b.runs} (${b.balls}), ${b.fours}x4, ${b.sixes}x6, SR ${b.strikeRate}`;
        if (b.isOut && b.dismissalText) text += ` (${b.dismissalText})`;
        if (bw) text += ` | Bowling: ${bw.wickets}/${bw.runsConceded} in ${bw.overs}`;
        return `${text}.`;
      }
    }
    for (const bw of inn.bowlers) {
      const last = bw.name.split(" ").pop()?.toLowerCase() ?? "";
      if (q.includes(bw.name.toLowerCase()) || (last.length >= 4 && q.includes(last))) {
        return `${bw.name} bowling figures: ${bw.wickets}/${bw.runsConceded} in ${bw.overs} overs (econ ${bw.economy}, wides: ${bw.wides}, no-balls: ${bw.noBalls}).`;
      }
    }
  }

  return REFUSAL_TEXT;
}

export async function askTheMatch(
  question: string,
  match: MatchRecord,
  cycleBalls: BallRecord[],
  llm?: LlmClient
): Promise<{
  answer: string;
  grounded: boolean;
  source: "gemini" | "groq" | "facts" | "guard_refusal";
}> {
  const cleaned = question.trim();
  const facts = buildGroundedFacts(match, cycleBalls);

  // Refuse clearly out-of-scope questions immediately without hitting LLM
  if (OUT_OF_SCOPE_PATTERNS.some((re) => re.test(cleaned))) {
    return {
      answer: REFUSAL_TEXT,
      grounded: true,
      source: "guard_refusal",
    };
  }

  if (llm && llm.isConfigured()) {
    const res = await llm.generate(
      `MATCH_FACTS:\n${JSON.stringify(facts)}\n\nUSER_QUESTION: ${cleaned}`,
      {
        system: [
          "You are the Krikbuzz Live stats assistant.",
          "Answer the user ONLY using the MATCH_FACTS JSON provided.",
          "NEVER invent, estimate, or recall outside statistics, historical records, weather, player ages, or future predictions.",
          "If a number or fact is not present in MATCH_FACTS, reply exactly with:",
          REFUSAL_TEXT,
          "Keep your answer concise (1-3 sentences), plain text, and accurate to every decimal.",
        ].join(" "),
        temperature: 0,
        maxTokens: 160,
        timeoutMs: 4500,
      }
    );

    if (res?.text) {
      const candidate = res.text.trim();
      if (verifyNumbersGrounded(candidate, facts)) {
        return {
          answer: candidate,
          grounded: true,
          source: res.provider,
        };
      }
      // Number-hallucination guardrail caught an ungrounded figure -> fall back safely
      console.warn(`[ai:ask] Rejected ungrounded number in LLM response: "${candidate}"`);
      return {
        answer: answerFromFactsDeterministically(cleaned, facts),
        grounded: true,
        source: "guard_refusal",
      };
    }
  }

  return {
    answer: answerFromFactsDeterministically(cleaned, facts),
    grounded: true,
    source: "facts",
  };
}
