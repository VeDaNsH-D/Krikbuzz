import { useRef } from "react";
import type { MatchSummary } from "../types";

const TEAM_COLORS: Record<string, { bg: string; fg: string; code: string }> = {
  IND: { bg: "#1d5fd1", fg: "#ffffff", code: "IN" },
  AUS: { bg: "#e5b81a", fg: "#132018", code: "AU" },
  ENG: { bg: "#cf2e2e", fg: "#ffffff", code: "EN" },
  SA: { bg: "#0d7a47", fg: "#f7d44c", code: "SA" },
  MI: { bg: "#0055a5", fg: "#f7d44c", code: "MI" },
  CSK: { bg: "#f4c414", fg: "#14213d", code: "CS" },
};

function TeamBadge({ short }: { short: string }) {
  const style = TEAM_COLORS[short.toUpperCase()] ?? {
    bg: "#1e3a30",
    fg: "#e8f5f0",
    code: short.slice(0, 2).toUpperCase(),
  };
  return (
    <span
      className="team-badge"
      style={{ background: style.bg, color: style.fg }}
      aria-hidden="true"
    >
      {style.code}
    </span>
  );
}

function formatTickerText(m: MatchSummary): string {
  const s = m.scorecard;
  if (s.resultText) return `${m.teamAShort} vs ${m.teamBShort} - ${s.resultText}`;
  if (s.legalBalls === 0 && s.runs === 0) {
    return `${m.teamAShort} vs ${m.teamBShort} - ${m.format.replace("_", " ")}`;
  }
  return `${m.teamAShort} vs ${m.teamBShort} - ${s.battingTeamShort} ${s.runs}/${s.wickets} (${s.overs})`;
}

interface MatchStripProps {
  matches: MatchSummary[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export function MatchStrip({ matches, selectedId, onSelect }: MatchStripProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  function scrollBy(delta: number) {
    scrollerRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  }

  if (matches.length === 0) return null;

  return (
    <section className="match-strip-wrap" aria-label="All live matches">
      {/* Dark ticker bar */}
      <div className="ticker-bar">
        <div className="ticker-inner">
          <span className="ticker-label">MATCHES</span>
          <div className="ticker-links">
            {matches.map((m) => (
              <button
                key={`ticker-${m.id}`}
                type="button"
                className={`ticker-item ${m.id === selectedId ? "active" : ""}`}
                onClick={() => onSelect(m.id)}
              >
                {formatTickerText(m)}
              </button>
            ))}
          </div>
          <span className="ticker-count">{matches.length} LIVE</span>
        </div>
      </div>

      {/* Horizontal card carousel */}
      <div className="carousel-outer">
        <button
          type="button"
          className="carousel-arrow left"
          aria-label="Scroll matches left"
          onClick={() => scrollBy(-300)}
        >
          ‹
        </button>

        <div className="match-carousel" ref={scrollerRef}>
          {matches.map((m) => {
            const s = m.scorecard;
            const isActive = m.id === selectedId;
            const battingIsA = s.battingTeamShort === m.teamAShort;

            const statusLine =
              s.resultText ??
              (s.status === "innings_break"
                ? `Innings break · Target ${s.target}`
                : s.target !== null
                  ? `Need ${Math.max(0, s.target - s.runs)} from ${s.ballsRemaining} balls`
                  : s.legalBalls === 0 && s.runs === 0
                    ? `${s.battingTeam} to bat · ${m.format.replace("_", " ")}`
                    : `CRR ${s.runRate.toFixed(2)} · Live`);

            return (
              <button
                key={m.id}
                type="button"
                className={`match-card ${isActive ? "active" : ""}`}
                onClick={() => onSelect(m.id)}
                aria-pressed={isActive}
              >
                <div className="match-card-top">
                  <span className="match-card-title">{m.title}</span>
                  <span className={`format-chip ${m.isDemo ? "demo" : ""}`}>
                    {m.isDemo ? "LIVE" : m.format.replace("_", " ")}
                  </span>
                </div>

                <div className="match-card-teams tabular">
                  <div className="match-card-team-row">
                    <span className="match-card-team-name">
                      <TeamBadge short={m.teamAShort} />
                      {m.teamAShort}
                    </span>
                    <span className={`match-card-score ${battingIsA ? "batting" : ""}`}>
                      {battingIsA
                        ? `${s.runs}-${s.wickets} (${s.overs})`
                        : s.innings === 2 && s.target !== null
                          ? `${s.target - 1}`
                          : "—"}
                    </span>
                  </div>

                  <div className="match-card-team-row">
                    <span className="match-card-team-name">
                      <TeamBadge short={m.teamBShort} />
                      {m.teamBShort}
                    </span>
                    <span className={`match-card-score ${!battingIsA ? "batting" : ""}`}>
                      {!battingIsA
                        ? `${s.runs}-${s.wickets} (${s.overs})`
                        : s.innings === 2 && s.target !== null
                          ? `${s.target - 1}`
                          : "—"}
                    </span>
                  </div>
                </div>

                <div
                  className={`match-card-status ${
                    s.resultText
                      ? "done"
                      : s.status === "innings_break"
                        ? "warn"
                        : ""
                  }`}
                >
                  {statusLine}
                </div>

                <div className="match-card-footer">
                  <span>{m.venue.split(",")[0]}</span>
                  <span className="match-card-cta">
                    {isActive ? "WATCHING" : "OPEN ▸"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="carousel-arrow right"
          aria-label="Scroll matches right"
          onClick={() => scrollBy(300)}
        >
          ›
        </button>
      </div>
    </section>
  );
}
