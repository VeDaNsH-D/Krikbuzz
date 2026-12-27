import { useEffect, useState } from "react";
import { api } from "../api";
import type { FormatStatLine, PlayerFormat, PlayerProfile } from "../types";
import { TeamBadge } from "./TeamBadge";

const PRESET_DUELS: Array<[string, string, string]> = [
  ["Kohli vs Babar", "virat-kohli", "babar-azam"],
  ["Bumrah vs Starc", "jasprit-bumrah", "mitchell-starc"],
  ["Rohit vs Head", "rohit-sharma", "travis-head"],
  ["Jadeja vs Hasaranga", "ravindra-jadeja", "wanindu-hasaranga"],
];

interface StatRowDef {
  label: string;
  a: number;
  b: number;
  lowerIsBetter?: boolean;
  decimals?: number;
}

function DuelRow({ label, a, b, lowerIsBetter = false, decimals = 0 }: StatRowDef) {
  const total = a + b;
  const pctA = total > 0 ? Math.round((a / total) * 100) : 50;
  const pctB = 100 - pctA;

  const aWins =
    lowerIsBetter
      ? a > 0 && (b === 0 || a < b)
      : a > b;
  const bWins =
    lowerIsBetter
      ? b > 0 && (a === 0 || b < a)
      : b > a;

  const fmt = (v: number) =>
    decimals > 0 ? v.toFixed(decimals) : Math.round(v).toLocaleString();

  return (
    <div className="cmp-row tabular">
      <div className="cmp-row-vals">
        <strong className={aWins ? "cmp-win" : ""}>{fmt(a)}</strong>
        <span className="cmp-row-label">{label}</span>
        <strong className={bWins ? "cmp-win-b" : ""}>{fmt(b)}</strong>
      </div>
      <div className="cmp-bar-track">
        <div
          className={`cmp-bar-a ${aWins ? "lead" : ""}`}
          style={{ width: `${pctA}%` }}
        />
        <div
          className={`cmp-bar-b ${bWins ? "lead" : ""}`}
          style={{ width: `${pctB}%` }}
        />
      </div>
    </div>
  );
}

interface PlayerCompareProps {
  allPlayers: PlayerProfile[];
}

export function PlayerCompare({ allPlayers }: PlayerCompareProps) {
  const [slugA, setSlugA] = useState("virat-kohli");
  const [slugB, setSlugB] = useState("babar-azam");
  const [format, setFormat] = useState<"All" | PlayerFormat>("All");
  const [detailA, setDetailA] = useState<PlayerProfile | null>(null);
  const [detailB, setDetailB] = useState<PlayerProfile | null>(null);

  useEffect(() => {
    let active = true;
    api.getPlayer(slugA).then((r) => active && setDetailA(r.player)).catch(() => {});
    return () => {
      active = false;
    };
  }, [slugA]);

  useEffect(() => {
    let active = true;
    api.getPlayer(slugB).then((r) => active && setDetailB(r.player)).catch(() => {});
    return () => {
      active = false;
    };
  }, [slugB]);

  const pA =
    (detailA?.slug === slugA ? detailA : null) ??
    allPlayers.find((p) => p.slug === slugA) ??
    allPlayers[0];
  const pB =
    (detailB?.slug === slugB ? detailB : null) ??
    allPlayers.find((p) => p.slug === slugB) ??
    allPlayers[1];

  if (!pA || !pB) {
    return <div className="card empty-state">Need at least two players to compare.</div>;
  }

  const sA: FormatStatLine = format === "All" ? pA.allFormats : pA.stats[format];
  const sB: FormatStatLine = format === "All" ? pB.allFormats : pB.stats[format];

  const rows: StatRowDef[] = [
    { label: "Matches", a: sA.matches, b: sB.matches },
    { label: "Runs", a: sA.runs, b: sB.runs },
    { label: "Batting Average", a: sA.average, b: sB.average, decimals: 2 },
    { label: "Strike Rate", a: sA.strikeRate, b: sB.strikeRate, decimals: 2 },
    { label: "Centuries (100s)", a: sA.hundreds, b: sB.hundreds },
    { label: "Fifties (50s)", a: sA.fifties, b: sB.fifties },
    { label: "Wickets", a: sA.wickets, b: sB.wickets },
    { label: "Economy", a: sA.economy, b: sB.economy, lowerIsBetter: true, decimals: 2 },
    { label: "5-Wicket Hauls", a: sA.fiveWickets, b: sB.fiveWickets },
  ];

  return (
    <div className="card cmp-shell">
      <div className="cmp-top">
        <div className="chip-row" style={{ marginBottom: 0 }}>
          {PRESET_DUELS.map(([label, a, b]) => (
            <button
              key={label}
              type="button"
              className={`chip ${slugA === a && slugB === b ? "active-chip" : ""}`}
              onClick={() => {
                setSlugA(a);
                setSlugB(b);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="pd-seg" role="tablist" aria-label="Comparison format">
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

      {/* Head-to-head player headers */}
      <div className="cmp-headers">
        <div className="cmp-player">
          <div className="cmp-avatar-box">
            {pA.photoUrl ? (
              <img src={pA.photoUrl} alt={pA.name} className="cmp-avatar" />
            ) : (
              <div className="cmp-avatar cmp-avatar-fallback">#{pA.jerseyNumber}</div>
            )}
          </div>
          <select
            className="select"
            aria-label="Select Player A"
            value={slugA}
            onChange={(e) => setSlugA(e.target.value)}
          >
            {allPlayers.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name} ({p.teamShort})
              </option>
            ))}
          </select>
          <div className="row" style={{ gap: "0.35rem", justifyContent: "center" }}>
            <TeamBadge short={pA.teamShort} size="sm" />
            <span className="muted" style={{ fontSize: "0.76rem" }}>{pA.role}</span>
          </div>
        </div>

        <div className="cmp-vs" aria-hidden="true">VS</div>

        <div className="cmp-player">
          <div className="cmp-avatar-box">
            {pB.photoUrl ? (
              <img src={pB.photoUrl} alt={pB.name} className="cmp-avatar" />
            ) : (
              <div className="cmp-avatar cmp-avatar-fallback b">#{pB.jerseyNumber}</div>
            )}
          </div>
          <select
            className="select"
            aria-label="Select Player B"
            value={slugB}
            onChange={(e) => setSlugB(e.target.value)}
          >
            {allPlayers.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name} ({p.teamShort})
              </option>
            ))}
          </select>
          <div className="row" style={{ gap: "0.35rem", justifyContent: "center" }}>
            <TeamBadge short={pB.teamShort} size="sm" />
            <span className="muted" style={{ fontSize: "0.76rem" }}>{pB.role}</span>
          </div>
        </div>
      </div>

      {/* Stat duel bars */}
      <div className="cmp-rows">
        {rows.map((r) => (
          <DuelRow key={r.label} {...r} />
        ))}
        <div className="cmp-row tabular">
          <div className="cmp-row-vals">
            <strong>{sA.highestScore}</strong>
            <span className="cmp-row-label">Highest Score</span>
            <strong>{sB.highestScore}</strong>
          </div>
        </div>
        <div className="cmp-row tabular">
          <div className="cmp-row-vals">
            <strong>{sA.bestBowling}</strong>
            <span className="cmp-row-label">Best Bowling</span>
            <strong>{sB.bestBowling}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
