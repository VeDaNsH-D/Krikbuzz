import { useEffect, useState } from "react";
import { api } from "../api";
import type { FormatStatLine, PlayerFormat, PlayerProfile } from "../types";
import { PlayerCompare } from "./PlayerCompare";
import { TeamBadge } from "./TeamBadge";

const TEAM_GLOW: Record<string, string> = {
  IND: "#1e66db",
  AUS: "#d9a914",
  ENG: "#c92b2b",
  SA: "#0d8a50",
  NZ: "#2d3b45",
  PAK: "#107a42",
  SL: "#193c8a",
};

const TEAMS = ["ALL", "IND", "AUS", "ENG", "SA", "NZ", "PAK", "SL"];
const ROLES = ["all", "Batter", "Bowler", "All-rounder", "WK-Batter"];

function calcAge(dob: string): number | null {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return age;
}

function FormatDonut({
  odi,
  test,
  t20i,
  label,
}: {
  odi: number;
  test: number;
  t20i: number;
  label: string;
}) {
  const total = Math.max(1, odi + test + t20i);
  const r = 42;
  const c = 2 * Math.PI * r;
  const odiLen = (odi / total) * c;
  const testLen = (test / total) * c;
  const t20Len = (t20i / total) * c;

  return (
    <div className="donut-wrap">
      <svg width="118" height="118" viewBox="0 0 118 118" aria-label={`${label} by format`}>
        <circle cx="59" cy="59" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="14" />
        <circle
          cx="59"
          cy="59"
          r={r}
          fill="none"
          stroke="#f5a623"
          strokeWidth="14"
          strokeDasharray={`${odiLen} ${c}`}
          strokeDashoffset={0}
          transform="rotate(-90 59 59)"
        />
        <circle
          cx="59"
          cy="59"
          r={r}
          fill="none"
          stroke="#9b6dff"
          strokeWidth="14"
          strokeDasharray={`${testLen} ${c}`}
          strokeDashoffset={-odiLen}
          transform="rotate(-90 59 59)"
        />
        <circle
          cx="59"
          cy="59"
          r={r}
          fill="none"
          stroke="#2ec5ff"
          strokeWidth="14"
          strokeDasharray={`${t20Len} ${c}`}
          strokeDashoffset={-(odiLen + testLen)}
          transform="rotate(-90 59 59)"
        />
        <text x="59" y="56" textAnchor="middle" fill="#ffffff" fontSize="15" fontWeight="800">
          {(odi + test + t20i).toLocaleString()}
        </text>
        <text x="59" y="71" textAnchor="middle" fill="#b7cfc7" fontSize="9.5" fontWeight="600">
          {label}
        </text>
      </svg>

      <div className="donut-legend tabular">
        <div>
          <span className="legend-dot" style={{ background: "#f5a623" }} />
          <span>ODI</span>
          <strong>{odi.toLocaleString()}</strong>
          <small>({Math.round((odi / total) * 100)}%)</small>
        </div>
        <div>
          <span className="legend-dot" style={{ background: "#9b6dff" }} />
          <span>Test</span>
          <strong>{test.toLocaleString()}</strong>
          <small>({Math.round((test / total) * 100)}%)</small>
        </div>
        <div>
          <span className="legend-dot" style={{ background: "#2ec5ff" }} />
          <span>T20I</span>
          <strong>{t20i.toLocaleString()}</strong>
          <small>({Math.round((t20i / total) * 100)}%)</small>
        </div>
      </div>
    </div>
  );
}

function RecentFormChart({
  data,
  unit,
}: {
  data: Array<{ label: string; value: number }>;
  unit: string;
}) {
  const maxVal = Math.max(10, ...data.map((d) => d.value));
  const w = 300;
  const h = 110;
  const padX = 24;
  const padTop = 26;
  const padBot = 24;
  const stepX = data.length > 1 ? (w - padX * 2) / (data.length - 1) : 0;

  const pts = data.map((d, i) => ({
    x: padX + i * stepX,
    y: padTop + (1 - d.value / maxVal) * (h - padTop - padBot),
    ...d,
  }));

  const line = pts.map((p) => `${p.x},${p.y}`).join(" ");
  const area = `${padX},${h - padBot} ${line} ${pts[pts.length - 1]?.x ?? padX},${h - padBot}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="form-chart" aria-label={`Recent form (${unit})`}>
      <defs>
        <linearGradient id="formGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5a623" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#f5a623" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#formGrad)" />
      <polyline points={line} fill="none" stroke="#f5a623" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => (
        <g key={`${p.label}-${i}`}>
          <circle cx={p.x} cy={p.y} r="4" fill="#f5a623" stroke="#0d1714" strokeWidth="2" />
          <rect x={p.x - 14} y={p.y - 22} width="28" height="16" rx="4" fill="rgba(255,255,255,0.12)" />
          <text x={p.x} y={p.y - 10.5} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">
            {p.value}
          </text>
          <text x={p.x} y={h - 6} textAnchor="middle" fill="#a8c0b7" fontSize="9" fontWeight="600">
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function PlayersView() {
  const [subMode, setSubMode] = useState<"profile" | "compare">("profile");
  const [allPlayers, setAllPlayers] = useState<PlayerProfile[]>([]);
  const [players, setPlayers] = useState<PlayerProfile[]>([]);
  const [team, setTeam] = useState("ALL");
  const [role, setRole] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedSlug, setSelectedSlug] = useState("virat-kohli");
  const [selectedDetail, setSelectedDetail] = useState<PlayerProfile | null>(null);
  const [format, setFormat] = useState<"All" | PlayerFormat>("All");
  const [loading, setLoading] = useState(true);
  const [photoBroken, setPhotoBroken] = useState<Record<string, boolean>>({});

  useEffect(() => {
    api
      .listPlayers()
      .then((res) => setAllPlayers(res.players))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .listPlayers({ team, role, q: query })
      .then((res) => {
        if (!active) return;
        setPlayers(res.players);
        if (res.players.length > 0 && !res.players.some((p) => p.slug === selectedSlug)) {
          setSelectedSlug(res.players[0].slug);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [team, role, query]);

  useEffect(() => {
    if (!selectedSlug) return;
    let active = true;
    api
      .getPlayer(selectedSlug)
      .then((res) => {
        if (active) setSelectedDetail(res.player);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedSlug]);

  const activePlayer =
    (selectedDetail?.slug === selectedSlug ? selectedDetail : null) ??
    players.find((p) => p.slug === selectedSlug) ??
    players[0] ??
    null;

  const stats: FormatStatLine | null = activePlayer
    ? format === "All"
      ? activePlayer.allFormats
      : activePlayer.stats[format]
    : null;

  const isBowler = activePlayer?.primaryMode === "bowling";
  const glow = activePlayer ? TEAM_GLOW[activePlayer.teamShort] ?? "#00d48f" : "#00d48f";
  const showPhoto = Boolean(activePlayer?.photoUrl && !photoBroken[activePlayer.slug]);
  const age = activePlayer ? calcAge(activePlayer.dob) : null;

  return (
    <section className="players-shell" aria-label="Player profiles and career statistics">
      {/* Filter & search bar */}
      <div className="players-toolbar card">
        <div className="pd-seg" role="tablist" aria-label="Players view mode">
          <button
            type="button"
            role="tab"
            aria-selected={subMode === "profile"}
            className={`pd-seg-btn ${subMode === "profile" ? "active" : ""}`}
            onClick={() => setSubMode("profile")}
          >
            Profile
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === "compare"}
            className={`pd-seg-btn ${subMode === "compare" ? "active" : ""}`}
            onClick={() => setSubMode("compare")}
          >
            Compare
          </button>
        </div>

        <input
          type="search"
          className="input players-search"
          placeholder="Search player or franchise (e.g. Kohli, Bumrah, CSK)..."
          aria-label="Search players"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="row" style={{ gap: "0.35rem" }}>
          {TEAMS.map((t) => (
            <button
              key={t}
              type="button"
              className={`chip ${team === t ? "active-chip" : ""}`}
              style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
              onClick={() => setTeam(t)}
            >
              {t !== "ALL" && <TeamBadge short={t} size="sm" />}
              {t}
            </button>
          ))}
        </div>

        <select
          className="select"
          aria-label="Filter by role"
          style={{ width: "auto", minWidth: 130 }}
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r === "all" ? "All roles" : r}
            </option>
          ))}
        </select>
      </div>

      {subMode === "compare" ? (
        <PlayerCompare allPlayers={allPlayers.length > 0 ? allPlayers : players} />
      ) : (
        <>
          {/* Horizontal roster picker */}
          <div className="roster-strip">
            {players.map((p) => (
              <button
                key={p.slug}
                type="button"
                className={`roster-pill ${p.slug === activePlayer?.slug ? "active" : ""}`}
                onClick={() => setSelectedSlug(p.slug)}
              >
                <TeamBadge short={p.teamShort} size="sm" />
                <span>{p.name}</span>
              </button>
            ))}
          </div>

          {loading && !activePlayer ? (
        <div className="card empty-state">Loading player profiles...</div>
      ) : !activePlayer || !stats ? (
        <div className="card empty-state">No players matched your filter.</div>
      ) : (
        <div className="player-dashboard" style={{ "--team-glow": glow } as React.CSSProperties}>
          {/* Left column: Player Profile & Details */}
          <aside className="pd-panel pd-profile">
            <div className="pd-panel-head">
              <span>Player Profile</span>
              <TeamBadge short={activePlayer.teamShort} size="md" />
            </div>

            <div className="pd-avatar-wrap">
              {showPhoto ? (
                <img
                  src={activePlayer.photoUrl!}
                  alt={activePlayer.name}
                  className="pd-avatar-img"
                  onError={() =>
                    setPhotoBroken((prev) => ({ ...prev, [activePlayer.slug]: true }))
                  }
                />
              ) : (
                <div className="pd-avatar-fallback" style={{ background: glow }}>
                  #{activePlayer.jerseyNumber}
                </div>
              )}
              <h2 className="pd-name">
                {activePlayer.name}
                <span className="pd-verified" title="Verified squad player">✓</span>
              </h2>
              <p className="pd-subtitle">
                {activePlayer.nationality} Cricketer · {activePlayer.battingStyle} {activePlayer.role}
              </p>

              <div className="pd-tags">
                {activePlayer.tags.map((tag, i) => (
                  <span key={tag} className={`pd-tag ${i === 0 ? "accent" : ""}`}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="pd-details-head">Player Details</div>
            <div className="pd-details-list">
              <div className="pd-detail-row">
                <span className="pd-detail-label">Full Name</span>
                <strong>{activePlayer.name}</strong>
              </div>
              <div className="pd-detail-row">
                <span className="pd-detail-label">Date of Birth</span>
                <strong>
                  {activePlayer.dob}
                  {age ? ` (Age ${age})` : ""}
                </strong>
              </div>
              <div className="pd-detail-row">
                <span className="pd-detail-label">Nationality</span>
                <strong>{activePlayer.nationality}</strong>
              </div>
              <div className="pd-detail-row">
                <span className="pd-detail-label">Playing Role</span>
                <strong>{activePlayer.role}</strong>
              </div>
              <div className="pd-detail-row">
                <span className="pd-detail-label">Batting Style</span>
                <strong>{activePlayer.battingStyle}</strong>
              </div>
              <div className="pd-detail-row">
                <span className="pd-detail-label">Bowling Style</span>
                <strong>{activePlayer.bowlingStyle}</strong>
              </div>
              <div className="pd-detail-row">
                <span className="pd-detail-label">Jersey Number</span>
                <strong>#{activePlayer.jerseyNumber}</strong>
              </div>
            </div>
          </aside>

          {/* Center column: Dramatic Player Spotlight */}
          <div className="pd-panel pd-spotlight">
            <div className="pd-spotlight-top">
              <span className="pd-jersey-wm">#{activePlayer.jerseyNumber}</span>
              <select
                className="pd-format-select"
                aria-label="Select format"
                value={format}
                onChange={(e) => setFormat(e.target.value as "All" | PlayerFormat)}
              >
                <option value="All">All Formats</option>
                <option value="ODI">ODI</option>
                <option value="T20I">T20I</option>
                <option value="Test">Test</option>
              </select>
            </div>

            <div className="pd-spotlight-media">
              {showPhoto ? (
                <img
                  src={activePlayer.photoUrl!}
                  alt={`${activePlayer.name} portrait`}
                  className="pd-spotlight-img"
                  onError={() =>
                    setPhotoBroken((prev) => ({ ...prev, [activePlayer.slug]: true }))
                  }
                />
              ) : (
                <div className="pd-spotlight-fallback">
                  <span>{activePlayer.jerseyNumber}</span>
                  <small>{activePlayer.name}</small>
                </div>
              )}
              <div className="pd-spotlight-fade" />
            </div>

            <div className="pd-spotlight-foot">
              <div className="pd-foot-chip">
                <span>Franchise</span>
                <strong>{activePlayer.franchise}</strong>
              </div>
              <div className="pd-foot-chip">
                <span>Matches</span>
                <strong className="tabular">{stats.matches}</strong>
              </div>
              <div className="pd-foot-chip">
                <span>{isBowler ? "Best Bowl" : "High Score"}</span>
                <strong className="tabular">
                  {isBowler ? stats.bestBowling : stats.highestScore}
                </strong>
              </div>
            </div>
          </div>

          {/* Right column: Career Statistics Dashboard */}
          <div className="pd-panel pd-stats">
            <div className="pd-stats-head">
              <h3>Career Statistics</h3>
              <div className="pd-seg" role="tablist" aria-label="Career format filter">
                {(["All", "ODI", "T20I", "Test"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    role="tab"
                    aria-selected={format === f}
                    className={`pd-seg-btn ${format === f ? "active" : ""}`}
                    onClick={() => setFormat(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="pd-kpi-grid tabular">
              <div className="pd-kpi">
                <span>Matches</span>
                <strong>{stats.matches.toLocaleString()}</strong>
              </div>
              <div className="pd-kpi">
                <span>{isBowler ? "Wickets" : "Runs"}</span>
                <strong>
                  {(isBowler ? stats.wickets : stats.runs).toLocaleString()}
                </strong>
              </div>
              <div className="pd-kpi">
                <span>Average</span>
                <strong>
                  {(isBowler ? stats.bowlingAverage : stats.average).toFixed(2)}
                </strong>
              </div>
              <div className="pd-kpi">
                <span>{isBowler ? "Economy" : "Strike Rate"}</span>
                <strong>
                  {(isBowler ? stats.economy : stats.strikeRate).toFixed(2)}
                </strong>
              </div>
            </div>

            <div className="pd-subhead">Performance Overview</div>
            <div className="pd-overview-grid tabular">
              <div className="pd-overview-tile">
                <span>{isBowler ? "5-Wkt Hauls" : "Centuries"}</span>
                <strong>{isBowler ? stats.fiveWickets : stats.hundreds}</strong>
              </div>
              <div className="pd-overview-tile">
                <span>{isBowler ? "4-Wkt Hauls" : "Fifties"}</span>
                <strong>{isBowler ? stats.fourWickets : stats.fifties}</strong>
              </div>
              <div className="pd-overview-tile">
                <span>{isBowler ? "Best Bowling" : "Highest Score"}</span>
                <strong>{isBowler ? stats.bestBowling : stats.highestScore}</strong>
              </div>
            </div>

            <div className="pd-subhead">
              {isBowler ? "Wickets by Format" : "Runs by Format"}
            </div>
            <FormatDonut
              odi={isBowler ? activePlayer.stats.ODI.wickets : activePlayer.stats.ODI.runs}
              test={isBowler ? activePlayer.stats.Test.wickets : activePlayer.stats.Test.runs}
              t20i={isBowler ? activePlayer.stats.T20I.wickets : activePlayer.stats.T20I.runs}
              label={isBowler ? "Total Wkts" : "Total Runs"}
            />

            <div className="pd-subhead">
              Recent Form <span className="muted" style={{ fontWeight: 500 }}>(Last 5 · {isBowler ? "wickets" : "runs"})</span>
            </div>
            <RecentFormChart
              data={activePlayer.recentForm}
              unit={isBowler ? "wickets" : "runs"}
            />
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
}
