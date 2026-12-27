import { useEffect, useState } from "react";
import type { MatchSummary, User } from "../types";
import { TeamBadge } from "./TeamBadge";

const POSTER_MAP: Record<string, string> = {
  demo: "/posters/ind-aus.jpg",
  "eng-sa-t20": "/posters/eng-sa.jpg",
  "mi-csk-mini": "/posters/mi-csk.jpg",
  "aus-eng-so": "/posters/aus-eng.jpg",
};

const FALLBACK_POSTERS = [
  "/posters/ind-aus.jpg",
  "/posters/eng-sa.jpg",
  "/posters/mi-csk.jpg",
  "/posters/aus-eng.jpg",
];

export function getMatchPoster(match: MatchSummary, index: number): string {
  return POSTER_MAP[match.id] ?? FALLBACK_POSTERS[index % FALLBACK_POSTERS.length];
}

const SLIDE_INTERVAL_MS = 5000;

interface HomeHeroProps {
  matches: MatchSummary[];
  activeMatchId: string;
  user: User | null;
  onWatchMatch: (matchId: string) => void;
  onSelectMatch: (matchId: string) => void;
  onOpenLogin: () => void;
  onJumpSection: (id: string) => void;
}

export function HomeHero({
  matches,
  activeMatchId,
  user,
  onWatchMatch,
  onSelectMatch,
  onOpenLogin,
  onJumpSection,
}: HomeHeroProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeMatches = matches.length > 0 ? matches : [];
  const currentIdx = safeMatches.length > 0 ? slideIdx % safeMatches.length : 0;
  const current = safeMatches[currentIdx] ?? null;

  useEffect(() => {
    if (safeMatches.length <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % safeMatches.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [safeMatches.length, paused]);

  useEffect(() => {
    const idx = safeMatches.findIndex((m) => m.id === activeMatchId);
    if (idx >= 0) setSlideIdx(idx);
  }, [activeMatchId, safeMatches.length]);

  const sc = current?.scorecard;
  const headline = current
    ? `${current.teamA} vs ${current.teamB}`
    : "The Home of Live Cricket";

  const subline = current && sc
    ? sc.resultText
      ? `${sc.resultText} · ${current.venue}`
      : sc.legalBalls === 0 && sc.runs === 0
        ? `${current.format.replace("_", " ")} · ${sc.battingTeam} to bat · ${current.venue}`
        : `${sc.battingTeamShort} ${sc.runs}/${sc.wickets} (${sc.overs} ov) · CRR ${sc.runRate.toFixed(2)} · ${current.venue}`
    : "Real-time ball-by-ball scores, AI commentary, predictions, fan chat, and grounded match Q&A.";

  return (
    <section
      className="hero-stage"
      aria-label="Featured live matches showcase"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Crossfading JioHotstar-style poster layers */}
      <div className="hero-bg-stack" aria-hidden="true">
        {safeMatches.length > 0 ? (
          safeMatches.map((m, idx) => (
            <img
              key={m.id}
              src={getMatchPoster(m, idx)}
              alt=""
              className={`hero-bg-img ${idx === currentIdx ? "visible" : ""}`}
            />
          ))
        ) : (
          <img src="/posters/ind-aus.jpg" alt="" className="hero-bg-img visible" />
        )}
        <div className="hero-vignette" />
      </div>

      {/* Main hero content */}
      <div className="hero-content">
        <div className="hero-left">
          <div className="hero-badges">
            <span className="hero-live-badge">
              <span className="conn-dot" aria-hidden="true" />
              {current?.isDemo ? "LIVE NOW" : current?.status === "completed" ? "RESULT" : "MATCH LIVE"}
            </span>
            {current && (
              <span className="hero-format-pill">
                {current.format.replace("_", " ")} · {current.oversPerInnings} OV
              </span>
            )}
          </div>

          <h1 className="hero-title">{headline}</h1>
          <p className="hero-subline tabular">{subline}</p>

          <div className="hero-cta-row">
            <button
              type="button"
              className="btn hero-watch-btn"
              onClick={() => {
                if (current) onWatchMatch(current.id);
              }}
            >
              ▶ Watch Live Centre
            </button>

            {user ? (
              <button
                type="button"
                className="btn hero-ghost-btn"
                onClick={() => onJumpSection("news-hub")}
              >
                Trending News ↓
              </button>
            ) : (
              <button
                type="button"
                className="btn hero-ghost-btn"
                onClick={onOpenLogin}
              >
                Log in / Sign up
              </button>
            )}
          </div>
        </div>

        {/* Floating Hotstar-style poster switcher card (inspired by screenshot's floating card) */}
        {safeMatches.length > 0 && (
          <aside className="hero-floating-card" aria-label="Switch featured live match">
            <div className="hero-float-head">
              <strong>Live Now</strong>
              <span className="muted" style={{ fontSize: "0.72rem" }}>
                {currentIdx + 1} / {safeMatches.length}
              </span>
            </div>

            {current && sc && (
              <div className="hero-float-score tabular">
                <span className="hero-float-teams row" style={{ gap: "0.35rem" }}>
                  <TeamBadge short={current.teamAShort} size="sm" />
                  <span>{current.teamAShort}</span>
                  <span className="muted" style={{ fontWeight: 500, fontSize: "0.75rem" }}>vs</span>
                  <TeamBadge short={current.teamBShort} size="sm" />
                  <span>{current.teamBShort}</span>
                </span>
                <strong>
                  {sc.battingTeamShort} {sc.runs}/{sc.wickets}{" "}
                  <span className="muted" style={{ fontWeight: 500, fontSize: "0.76rem" }}>
                    ({sc.overs})
                  </span>
                </strong>
              </div>
            )}

            <div className="hero-poster-thumbs">
              {safeMatches.map((m, idx) => {
                const active = idx === currentIdx;
                return (
                  <button
                    key={`thumb-${m.id}`}
                    type="button"
                    className={`hero-poster-thumb ${active ? "active" : ""}`}
                    aria-label={`Preview ${m.teamA} vs ${m.teamB}`}
                    aria-pressed={active}
                    onClick={() => {
                      setSlideIdx(idx);
                      onSelectMatch(m.id);
                    }}
                  >
                    <img src={getMatchPoster(m, idx)} alt="" />
                    <span className="hero-thumb-label">
                      {m.teamAShort} v {m.teamBShort}
                    </span>
                    {active && !paused && (
                      <span
                        key={`${m.id}-${currentIdx}`}
                        className="hero-thumb-progress"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
