import { useEffect, useState } from "react";
import { api } from "../api";
import type { FullMatchState, InningsState } from "../types";
import { TeamBadge } from "./TeamBadge";

interface ScorecardTabProps {
  matchId: string;
  lastSeq: number;
  cycleNumber: number;
}

export function ScorecardTab({ matchId, lastSeq, cycleNumber }: ScorecardTabProps) {
  const [state, setState] = useState<FullMatchState | null>(null);
  const [selectedInn, setSelectedInn] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getMatchDetail(matchId)
      .then((res) => {
        if (!active) return;
        setState(res.match.state);
        setSelectedInn((prev) => {
          if (res.match.state.currentInnings === 2 && res.match.state.innings[2] && prev === 1) {
            return prev;
          }
          if (!res.match.state.innings[2]) return 1;
          return prev;
        });
        setError(null);
      })
      .catch(() => {
        if (active) setError("Could not load detailed scorecard.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchId, lastSeq, cycleNumber]);

  if (loading && !state) {
    return <div className="empty-state">Loading full scorecard...</div>;
  }

  if (error && !state) {
    return <div className="alert alert-error">{error}</div>;
  }

  if (!state) {
    return <div className="empty-state">No scorecard data available yet.</div>;
  }

  const inn: InningsState =
    selectedInn === 2 && state.innings[2] ? state.innings[2] : state.innings[1];
  const batters = inn.battingOrder
    .map((name) => inn.batters[name])
    .filter(Boolean);
  const bowlers = Object.values(inn.bowlers);

  return (
    <div className="scorecard-full">
      {/* Innings selector */}
      <div className="sc-inn-bar">
        <button
          type="button"
          className={`sc-inn-btn ${selectedInn === 1 ? "active" : ""}`}
          onClick={() => setSelectedInn(1)}
        >
          <TeamBadge short={state.innings[1].battingTeamShort} size="sm" />
          <span>{state.innings[1].battingTeamShort}</span>
          <strong className="tabular">
            {state.innings[1].runs}/{state.innings[1].wickets}
          </strong>
        </button>

        {state.innings[2] && (
          <button
            type="button"
            className={`sc-inn-btn ${selectedInn === 2 ? "active" : ""}`}
            onClick={() => setSelectedInn(2)}
          >
            <TeamBadge short={state.innings[2].battingTeamShort} size="sm" />
            <span>{state.innings[2].battingTeamShort}</span>
            <strong className="tabular">
              {state.innings[2].runs}/{state.innings[2].wickets}
            </strong>
          </button>
        )}
      </div>

      {/* Batting Table */}
      <div className="sc-section">
        <div className="sc-section-head">
          <span>Batting · {inn.battingTeam}</span>
          <span className="tabular muted">
            {inn.runs}/{inn.wickets} ({inn.overs} ov · RR {inn.runRate.toFixed(2)})
          </span>
        </div>

        <div className="sc-table-wrap">
          <table className="table tabular sc-table" aria-label={`${inn.battingTeam} batting scorecard`}>
            <thead>
              <tr>
                <th>Batter</th>
                <th>R</th>
                <th>B</th>
                <th>4s</th>
                <th>6s</th>
                <th>SR</th>
              </tr>
            </thead>
            <tbody>
              {batters.map((b) => {
                const onStrike = !b.isOut && !inn.completed && b.name === inn.striker;
                const atCrease =
                  !b.isOut && !inn.completed && (b.name === inn.striker || b.name === inn.nonStriker);
                return (
                  <tr key={b.name} className={atCrease ? "sc-active-row" : ""}>
                    <td>
                      <div className="sc-batter-name">
                        {onStrike && <span className="sc-strike-dot" title="On strike" />}
                        <strong>{b.name}{onStrike ? "*" : ""}</strong>
                      </div>
                      <div className="sc-dismissal">
                        {b.isOut ? b.dismissalText : inn.completed ? "not out" : "batting"}
                      </div>
                    </td>
                    <td><strong>{b.runs}</strong></td>
                    <td className="muted">{b.balls}</td>
                    <td className="muted">{b.fours}</td>
                    <td className="muted">{b.sixes}</td>
                    <td className="muted">{b.strikeRate.toFixed(1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="sc-extras-row tabular">
          <span>Extras</span>
          <strong>{inn.extras.total}</strong>
          <span className="muted">
            (wd {inn.extras.wides}, nb {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes})
          </span>
        </div>
      </div>

      {/* Fall of Wickets */}
      {inn.fallOfWickets.length > 0 && (
        <div className="sc-section">
          <div className="sc-section-head">
            <span>Fall of Wickets</span>
          </div>
          <div className="sc-fow-list tabular">
            {inn.fallOfWickets.map((f) => (
              <span key={f.wicketNumber} className="sc-fow-chip">
                <strong>{f.runs}-{f.wicketNumber}</strong> {f.batter.split(" ").pop()} ({f.overs})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Bowling Table */}
      <div className="sc-section">
        <div className="sc-section-head">
          <span>Bowling · {inn.bowlingTeam}</span>
        </div>
        <div className="sc-table-wrap">
          <table className="table tabular sc-table" aria-label={`${inn.bowlingTeam} bowling figures`}>
            <thead>
              <tr>
                <th>Bowler</th>
                <th>O</th>
                <th>R</th>
                <th>W</th>
                <th>Econ</th>
              </tr>
            </thead>
            <tbody>
              {bowlers.map((bw) => {
                const active = !inn.completed && bw.name === inn.currentBowler;
                return (
                  <tr key={bw.name} className={active ? "sc-active-row" : ""}>
                    <td>
                      <div className="sc-batter-name">
                        {active && <span className="sc-strike-dot" title="Bowling now" />}
                        <strong>{bw.name}</strong>
                      </div>
                      {(bw.wides > 0 || bw.noBalls > 0) && (
                        <div className="sc-dismissal">
                          wd {bw.wides} · nb {bw.noBalls}
                        </div>
                      )}
                    </td>
                    <td>{bw.overs}</td>
                    <td>{bw.runsConceded}</td>
                    <td><strong>{bw.wickets}</strong></td>
                    <td className="muted">{bw.economy.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
