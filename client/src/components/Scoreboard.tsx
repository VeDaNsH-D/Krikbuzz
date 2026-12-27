import type { InningsSummary, MatchSummary, ScoreSnapshot } from "../types";
import { TeamBadge } from "./TeamBadge";

export function pillTone(label: string): string {
  if (label.includes("W") && !label.includes("Wd")) return "wicket";
  if (label.includes("Wd") || label.includes("Nb") || label.endsWith("b")) return "extra";
  if (label === "6") return "six";
  if (label === "4") return "four";
  return "";
}

interface ScoreboardProps {
  match: MatchSummary;
  scorecard: ScoreSnapshot;
  summaries: InningsSummary[];
  isOfflineCached?: boolean;
}

export function Scoreboard({
  match,
  scorecard,
  summaries,
  isOfflineCached = false,
}: ScoreboardProps) {
  const needed =
    scorecard.target !== null ? Math.max(0, scorecard.target - scorecard.runs) : null;

  return (
    <section
      className="card score-hero"
      aria-label="Live scoreboard"
      aria-live="polite"
    >
      <div className="match-meta">
        <span>
          <strong>{match.title}</strong> · {match.format.replace("_", " ")}
        </span>
        <span>
          {isOfflineCached ? "Offline snapshot · " : ""}
          {match.venue}
        </span>
      </div>

      <div className="score-main">
        <div>
          <div className="team-title row" style={{ gap: "0.45rem" }}>
            <TeamBadge short={scorecard.battingTeamShort} size="md" />
            <span>
              {scorecard.battingTeam} ({scorecard.battingTeamShort}) · Inn {scorecard.innings}
            </span>
          </div>
          <div className="tabular">
            <span className="score-digits">
              {scorecard.runs}/{scorecard.wickets}
            </span>
            <span className="score-overs">
              ({scorecard.overs} / {match.oversPerInnings})
            </span>
          </div>
        </div>

        <div className="rate-box tabular">
          <div>
            CRR <strong>{scorecard.runRate.toFixed(2)}</strong>
          </div>
          {scorecard.target !== null && (
            <>
              <div>
                Target <strong>{scorecard.target}</strong>
              </div>
              {scorecard.requiredRunRate !== null && (
                <div>
                  RRR <strong>{scorecard.requiredRunRate.toFixed(2)}</strong>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {scorecard.resultText ? (
        <div className="status-banner" role="status">
          {scorecard.resultText}
        </div>
      ) : scorecard.status === "innings_break" ? (
        <div className="status-banner" role="status">
          Innings Break · {scorecard.bowlingTeam} need {scorecard.target} to win
        </div>
      ) : needed !== null ? (
        <div className="status-banner" role="status">
          Need {needed} run{needed === 1 ? "" : "s"} in {scorecard.ballsRemaining} ball
          {scorecard.ballsRemaining === 1 ? "" : "s"}
        </div>
      ) : null}

      <div className="players-grid tabular">
        <div>
          <div className="player-row">
            <strong>{scorecard.striker.name}*</strong>
            <span>
              {scorecard.striker.runs} ({scorecard.striker.balls})
            </span>
          </div>
          <div className="player-row muted">
            <span>{scorecard.nonStriker.name}</span>
            <span>
              {scorecard.nonStriker.runs} ({scorecard.nonStriker.balls})
            </span>
          </div>
        </div>
        <div>
          <div className="player-row">
            <strong>{scorecard.bowler.name}</strong>
            <span>
              {scorecard.bowler.wickets}/{scorecard.bowler.runs}
            </span>
          </div>
          <div className="player-row muted">
            <span>{scorecard.bowler.overs} ov</span>
            <span>Econ {scorecard.bowler.economy.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <div className="over-strip" aria-label="Current over deliveries">
        <span className="over-label">This over</span>
        {scorecard.currentOverBalls.length === 0 ? (
          <span className="muted" style={{ fontSize: "0.78rem" }}>
            Waiting for first delivery...
          </span>
        ) : (
          scorecard.currentOverBalls.map((label, idx) => (
            <span key={`${label}-${idx}`} className={`ball-pill ${pillTone(label)}`}>
              {label}
            </span>
          ))
        )}
      </div>

      {summaries.length > 0 && (
        <div className="summary-card" aria-label="AI innings summary">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>Innings {summaries[summaries.length - 1].innings} AI Recap</strong>
            <span className="badge badge-accent">3 Highlights</span>
          </div>
          <p style={{ margin: "0.35rem 0 0", color: "var(--text)" }}>
            {summaries[summaries.length - 1].summary}
          </p>
          <ul>
            {summaries[summaries.length - 1].highlights.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
