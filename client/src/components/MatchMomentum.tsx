import { useEffect, useState } from "react";
import { api } from "../api";
import type { FullMatchState, MatchSummary, ScoreSnapshot } from "../types";
import { TeamBadge } from "./TeamBadge";

const TEAM_CHART_COLOR: Record<string, string> = {
  IND: "#2a7fff",
  AUS: "#f5b82e",
  ENG: "#ef4444",
  SA: "#00c47a",
  NZ: "#94a3b8",
  PAK: "#16a34a",
  SL: "#3b82f6",
  MI: "#0074e4",
  CSK: "#facc15",
};

function teamColor(short: string, fallback: string): string {
  return TEAM_CHART_COLOR[short.toUpperCase()] ?? fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function computeWinProbability(
  state: FullMatchState,
  scorecard: ScoreSnapshot
): { battingPct: number; bowlingPct: number } {
  if (state.status === "completed") {
    if (!state.winningTeam) return { battingPct: 50, bowlingPct: 50 };
    const battingWon = state.winningTeam === scorecard.battingTeam;
    return battingWon ? { battingPct: 100, bowlingPct: 0 } : { battingPct: 0, bowlingPct: 100 };
  }

  const maxBalls = Math.max(6, state.oversPerInnings * 6);
  const inn = state.currentInnings === 2 && state.innings[2] ? state.innings[2] : state.innings[1];
  const wktsInHand = Math.max(0, state.maxWickets - inn.wickets);
  const wktRatio = wktsInHand / Math.max(1, state.maxWickets);

  // Expected par run rate per format
  const parRr =
    state.oversPerInnings <= 2
      ? 11.5
      : state.oversPerInnings <= 5
        ? 10.2
        : state.oversPerInnings <= 10
          ? 9.4
          : state.oversPerInnings <= 20
            ? 8.5
            : 5.8;

  if (state.currentInnings === 1 || state.target === null) {
    const rrDiff = inn.legalBalls > 0 ? inn.runRate - parRr : 0;
    const progress = inn.legalBalls / maxBalls;
    const logit = rrDiff * 0.28 + (wktRatio - 0.85) * (1.2 + progress * 1.4);
    const prob = 1 / (1 + Math.exp(-logit));
    const battingPct = clamp(Math.round(prob * 100), 8, 92);
    return { battingPct, bowlingPct: 100 - battingPct };
  }

  // 2nd innings chase model
  const needed = Math.max(0, state.target - inn.runs);
  const ballsLeft = Math.max(0, maxBalls - inn.legalBalls);
  if (needed === 0) return { battingPct: 100, bowlingPct: 0 };
  if (ballsLeft === 0 || wktsInHand === 0) return { battingPct: 0, bowlingPct: 100 };

  const rrr = (needed * 6) / ballsLeft;
  const rrrPressure = (parRr * (0.7 + 0.5 * wktRatio) - rrr) * 0.34;
  const resourceBonus = (wktRatio - 0.5) * 1.6;
  const logit = rrrPressure + resourceBonus;
  const prob = 1 / (1 + Math.exp(-logit));
  const battingPct = clamp(Math.round(prob * 100), 3, 97);
  return { battingPct, bowlingPct: 100 - battingPct };
}

function overSeries(overRuns: Record<number, number>, maxOvers: number): number[] {
  const arr: number[] = [];
  for (let o = 1; o <= maxOvers; o += 1) {
    arr.push(overRuns[o] ?? 0);
  }
  return arr;
}

function cumulative(values: number[]): number[] {
  let sum = 0;
  return values.map((v) => {
    sum += v;
    return sum;
  });
}

interface MatchMomentumProps {
  match: MatchSummary;
  scorecard: ScoreSnapshot;
}

export function MatchMomentum({ match, scorecard }: MatchMomentumProps) {
  const [state, setState] = useState<FullMatchState | null>(null);
  const [chartMode, setChartMode] = useState<"manhattan" | "worm">("manhattan");

  useEffect(() => {
    let active = true;
    api
      .getMatchDetail(match.id)
      .then((res) => {
        if (active) setState(res.match.state);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [match.id, match.lastSeq, scorecard.cycleNumber]);

  if (!state) return null;

  const { battingPct, bowlingPct } = computeWinProbability(state, scorecard);
  const colorBat = teamColor(scorecard.battingTeamShort, "#00d48f");
  const colorBowl = teamColor(scorecard.bowlingTeamShort, "#f5b82e");

  const inn1 = state.innings[1];
  const inn2 = state.innings[2];
  const highestStartedOver = Math.max(
    1,
    Math.ceil(inn1.legalBalls / 6),
    inn2 ? Math.ceil(inn2.legalBalls / 6) : 0,
    ...Object.keys(inn1.overRuns).map(Number),
    ...(inn2 ? Object.keys(inn2.overRuns).map(Number) : [])
  );
  const oversToShow = Math.min(state.oversPerInnings, Math.max(highestStartedOver, Math.min(5, state.oversPerInnings)));

  const s1 = overSeries(inn1.overRuns, oversToShow);
  const s2 = inn2 ? overSeries(inn2.overRuns, oversToShow) : [];
  const c1 = cumulative(s1);
  const c2 = inn2 ? cumulative(s2) : [];

  const color1 = teamColor(inn1.battingTeamShort, "#00d48f");
  const color2 = inn2 ? teamColor(inn2.battingTeamShort, "#f5b82e") : "#f5b82e";

  const w = 360;
  const h = 132;
  const padL = 28;
  const padR = 14;
  const padT = 18;
  const padB = 24;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxMan = Math.max(6, ...s1, ...s2);
  const maxWorm = Math.max(12, ...c1, ...c2);

  return (
    <section className="card momentum-card" aria-label="Live win probability and momentum charts">
      <div className="mom-head">
        <span className="mom-title">Win Probability</span>
        <div className="pd-seg" role="tablist" aria-label="Momentum chart mode">
          <button
            type="button"
            role="tab"
            aria-selected={chartMode === "manhattan"}
            className={`pd-seg-btn ${chartMode === "manhattan" ? "active" : ""}`}
            onClick={() => setChartMode("manhattan")}
          >
            Manhattan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={chartMode === "worm"}
            className={`pd-seg-btn ${chartMode === "worm" ? "active" : ""}`}
            onClick={() => setChartMode("worm")}
          >
            Worm
          </button>
        </div>
      </div>

      {/* Win probability split bar */}
      <div className="wp-labels tabular">
        <span className="row" style={{ gap: "0.35rem" }}>
          <TeamBadge short={scorecard.battingTeamShort} size="sm" />
          <strong>{scorecard.battingTeamShort}</strong>
          <span>{battingPct}%</span>
        </span>
        <span className="row" style={{ gap: "0.35rem" }}>
          <span>{bowlingPct}%</span>
          <strong>{scorecard.bowlingTeamShort}</strong>
          <TeamBadge short={scorecard.bowlingTeamShort} size="sm" />
        </span>
      </div>
      <div className="wp-track" role="img" aria-label={`${scorecard.battingTeamShort} ${battingPct}% vs ${scorecard.bowlingTeamShort} ${bowlingPct}% win probability`}>
        <div
          className="wp-fill"
          style={{ width: `${battingPct}%`, background: colorBat }}
        />
        <div
          className="wp-fill"
          style={{ width: `${bowlingPct}%`, background: colorBowl }}
        />
      </div>

      {/* Chart legend */}
      <div className="mom-legend">
        <span>
          <i style={{ background: color1 }} /> {inn1.battingTeamShort} (Inn 1)
        </span>
        {inn2 && (
          <span>
            <i style={{ background: color2 }} /> {inn2.battingTeamShort} (Inn 2)
          </span>
        )}
      </div>

      {chartMode === "manhattan" ? (
        <svg viewBox={`0 0 ${w} ${h}`} className="mom-svg" aria-label="Manhattan runs per over chart">
          <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="currentColor" strokeOpacity="0.18" />
          <text x={padL - 5} y={padT + 4} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.55">
            {maxMan}
          </text>
          <text x={padL - 5} y={padT + plotH} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.55">
            0
          </text>

          {s1.map((val, i) => {
            const slotW = plotW / oversToShow;
            const barW = inn2 ? Math.min(18, slotW * 0.34) : Math.min(26, slotW * 0.56);
            const cx = padL + i * slotW + slotW / 2;
            const bh1 = (val / maxMan) * plotH;
            const val2 = s2[i] ?? 0;
            const bh2 = (val2 / maxMan) * plotH;
            const x1 = inn2 ? cx - barW - 1.5 : cx - barW / 2;
            const x2 = cx + 1.5;

            return (
              <g key={`ov-${i + 1}`}>
                <rect x={x1} y={padT + plotH - bh1} width={barW} height={Math.max(1, bh1)} rx="3" fill={color1} opacity="0.9" />
                {val > 0 && (
                  <text x={x1 + barW / 2} y={padT + plotH - bh1 - 3} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="currentColor" opacity="0.85">
                    {val}
                  </text>
                )}
                {inn2 && (i * 6 < inn2.legalBalls || (inn2.overRuns[i + 1] ?? 0) > 0) && (
                  <>
                    <rect x={x2} y={padT + plotH - bh2} width={barW} height={Math.max(1, bh2)} rx="3" fill={color2} opacity="0.92" />
                    {val2 > 0 && (
                      <text x={x2 + barW / 2} y={padT + plotH - bh2 - 3} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="currentColor" opacity="0.85">
                        {val2}
                      </text>
                    )}
                  </>
                )}
                <text x={cx} y={h - 6} textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.6">
                  O{i + 1}
                </text>
              </g>
            );
          })}
        </svg>
      ) : (
        <svg viewBox={`0 0 ${w} ${h}`} className="mom-svg" aria-label="Worm cumulative runs chart">
          <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="currentColor" strokeOpacity="0.18" />
          <text x={padL - 5} y={padT + 4} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.55">
            {maxWorm}
          </text>
          <text x={padL - 5} y={padT + plotH} textAnchor="end" fontSize="9" fill="currentColor" opacity="0.55">
            0
          </text>
          {(() => {
            const xAt = (idx: number) => padL + (idx / Math.max(1, oversToShow)) * plotW;
            const yAt = (val: number) => padT + plotH - (val / maxWorm) * plotH;

            const pts1 = [`${xAt(0)},${yAt(0)}`, ...c1.map((v, i) => `${xAt(i + 1)},${yAt(v)}`)].join(" ");
            const completedInn2Overs = inn2
              ? Math.min(oversToShow, Math.max(Math.ceil(inn2.legalBalls / 6), ...Object.keys(inn2.overRuns).map(Number), 0))
              : 0;
            const pts2 = inn2
              ? [`${xAt(0)},${yAt(0)}`, ...c2.slice(0, completedInn2Overs).map((v, i) => `${xAt(i + 1)},${yAt(v)}`)].join(" ")
              : "";

            return (
              <>
                <polyline points={pts1} fill="none" stroke={color1} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                {c1.map((v, i) => (
                  <circle key={`w1-${i}`} cx={xAt(i + 1)} cy={yAt(v)} r="3.2" fill={color1} />
                ))}
                {inn2 && pts2 && (
                  <>
                    <polyline points={pts2} fill="none" stroke={color2} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    {c2.slice(0, completedInn2Overs).map((v, i) => (
                      <circle key={`w2-${i}`} cx={xAt(i + 1)} cy={yAt(v)} r="3.2" fill={color2} />
                    ))}
                  </>
                )}
                {Array.from({ length: oversToShow }, (_, i) => (
                  <text key={`wx-${i}`} x={xAt(i + 1)} y={h - 6} textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.6">
                    O{i + 1}
                  </text>
                ))}
              </>
            );
          })()}
        </svg>
      )}
    </section>
  );
}
