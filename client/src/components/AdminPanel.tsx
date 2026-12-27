import { useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { MatchSummary, MetaOptions, SimulatorConfig } from "../types";

interface AdminPanelProps {
  match: MatchSummary;
  onMatchesChanged: (selectMatchId?: string) => void;
}

export function AdminPanel({ match, onMatchesChanged }: AdminPanelProps) {
  const [sim, setSim] = useState<SimulatorConfig | null>(null);
  const [meta, setMeta] = useState<MetaOptions | null>(null);
  const [metrics, setMetrics] = useState<Awaited<ReturnType<typeof api.getAdminMetrics>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newFormat, setNewFormat] = useState("T20");
  const [newTeamA, setNewTeamA] = useState("MI");
  const [newTeamB, setNewTeamB] = useState("CSK");

  useEffect(() => {
    void api.getSimulator(match.id).then((r) => setSim(r.simulator)).catch(() => {});
    void api.getMetaOptions().then(setMeta).catch(() => {});
  }, [match.id]);

  useEffect(() => {
    const pull = () => {
      void api.getAdminMetrics().then(setMetrics).catch(() => {});
    };
    pull();
    const timer = window.setInterval(pull, 5000);
    return () => window.clearInterval(timer);
  }, []);

  async function runAction(body: Record<string, unknown>, label: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.simulate(match.id, body);
      setSim(res.simulator);
      setNotice(label);
      onMatchesChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateMatch() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.createMatch({
        format: newFormat,
        teamA: newTeamA,
        teamB: newTeamB,
      });
      setNotice(`Created ${res.match.title}`);
      onMatchesChanged(res.match.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create match");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" aria-label="Admin simulator controls">
      <div className="row" style={{ justifyContent: "space-between", marginBottom: "0.7rem" }}>
        <strong style={{ fontSize: "0.9rem" }}>Admin Simulator Controls</strong>
        <span className="badge badge-admin">
          {sim?.running ? `Auto ${sim.intervalMs}ms` : "Manual"}
        </span>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      )}

      <div className="stack">
        <div className="row">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={busy}
            onClick={() => runAction({ action: "ball" }, "Bowled 1 ball")}
          >
            +1 Ball
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() => runAction({ action: "over" }, "Simulated over")}
          >
            +1 Over
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() =>
              runAction({ action: "ball", event: { runsOffBat: 4 } }, "Bowled FOUR")
            }
          >
            4
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() =>
              runAction({ action: "ball", event: { runsOffBat: 6 } }, "Bowled SIX")
            }
          >
            6
          </button>
          <button
            type="button"
            className="btn btn-sm btn-danger"
            disabled={busy}
            onClick={() =>
              runAction(
                { action: "ball", event: { isWicket: true, wicketType: "bowled" } },
                "Bowled WICKET"
              )
            }
          >
            W
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() =>
              runAction(
                { action: "ball", event: { extraType: "wide", extraRuns: 1 } },
                "Bowled WIDE"
              )
            }
          >
            Wd
          </button>
        </div>

        <div className="row">
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() =>
              sim?.running
                ? runAction({ action: "stop_auto" }, "Paused auto simulator")
                : runAction(
                    { action: "start_auto", intervalMs: sim?.intervalMs ?? 2500 },
                    "Started auto simulator"
                  )
            }
          >
            {sim?.running ? "Pause Auto" : "Start Auto"}
          </button>

          <select
            className="select"
            aria-label="Simulation pitch mode"
            style={{ width: "auto", flex: 1, minWidth: 150 }}
            value={sim?.mode ?? "balanced"}
            onChange={(e) =>
              void runAction(
                { action: "configure", mode: e.target.value },
                `Mode: ${e.target.value}`
              )
            }
          >
            {(meta?.modes ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            className="select"
            aria-label="Reset demo match format"
            style={{ width: "auto" }}
            value=""
            onChange={(e) => {
              if (!e.target.value) return;
              void runAction(
                { action: "reset", format: e.target.value },
                `Reset as ${e.target.value}`
              );
            }}
          >
            <option value="">Reset format...</option>
            {(meta?.formats ?? []).map((f) => (
              <option key={f.id} value={f.id}>
                {f.label} ({f.oversPerInnings} ov)
              </option>
            ))}
          </select>
        </div>

        {meta && (
          <div
            style={{
              paddingTop: "0.7rem",
              borderTop: "1px solid var(--border)",
            }}
          >
            <div className="muted" style={{ fontSize: "0.74rem", marginBottom: "0.4rem" }}>
              Spin up another live match
            </div>
            <div className="row">
              <select
                className="select"
                aria-label="New match format"
                style={{ width: "auto", flex: 1 }}
                value={newFormat}
                onChange={(e) => setNewFormat(e.target.value)}
              >
                {meta.formats.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
              <select
                className="select"
                aria-label="Team A"
                style={{ width: "auto" }}
                value={newTeamA}
                onChange={(e) => setNewTeamA(e.target.value)}
              >
                {meta.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.shortName}
                  </option>
                ))}
              </select>
              <select
                className="select"
                aria-label="Team B"
                style={{ width: "auto" }}
                value={newTeamB}
                onChange={(e) => setNewTeamB(e.target.value)}
              >
                {meta.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.shortName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={busy}
                onClick={handleCreateMatch}
              >
                Create
              </button>
            </div>
          </div>
        )}
        {metrics && (
          <div className="metrics-strip tabular" aria-label="Live server telemetry">
            <div className="metric-chip">
              <span>Bus</span>
              <strong>{metrics.busKind.toUpperCase()}</strong>
            </div>
            <div className="metric-chip">
              <span>WS Clients</span>
              <strong>{metrics.wsConnections}</strong>
            </div>
            <div className="metric-chip">
              <span>Ask Cache</span>
              <strong>{metrics.askCache.hits} hits</strong>
            </div>
            <div className="metric-chip">
              <span>RAM</span>
              <strong>{metrics.memoryMb} MB</strong>
            </div>
            {metrics.aiProviders && (
              <>
                <div className="metric-chip">
                  <span>Gemini</span>
                  <strong>
                    {metrics.aiProviders.gemini.cooldownRemainingSec > 0
                      ? `CD ${metrics.aiProviders.gemini.cooldownRemainingSec}s`
                      : `${metrics.aiProviders.gemini.successes}/${metrics.aiProviders.gemini.calls}`}
                  </strong>
                </div>
                <div className="metric-chip">
                  <span>Groq</span>
                  <strong>
                    {metrics.aiProviders.groq.cooldownRemainingSec > 0
                      ? `CD ${metrics.aiProviders.groq.cooldownRemainingSec}s`
                      : `${metrics.aiProviders.groq.successes}/${metrics.aiProviders.groq.calls}`}
                  </strong>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
