import { useState } from "react";
import { api, ApiError } from "../api";
import type {
  LeaderboardEntry,
  PredictionRecord,
  RunsBucket,
  User,
} from "../types";

const BUCKETS: RunsBucket[] = ["0-5", "6-10", "11+"];

interface PredictionsTabProps {
  matchId: string;
  user: User | null;
  nextOpenOver: { innings: 1 | 2; over: number } | null;
  myPredictions: PredictionRecord[];
  leaderboard: LeaderboardEntry[];
  onPredicted: () => void;
  onRequireLogin: () => void;
}

export function PredictionsTab({
  matchId,
  user,
  nextOpenOver,
  myPredictions,
  leaderboard,
  onPredicted,
  onRequireLogin,
}: PredictionsTabProps) {
  const [selected, setSelected] = useState<RunsBucket>("6-10");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const alreadyPredicted =
    nextOpenOver &&
    myPredictions.some(
      (p) => p.innings === nextOpenOver.innings && p.overNumber === nextOpenOver.over
    );

  async function handleSubmit() {
    if (!user) {
      onRequireLogin();
      return;
    }
    if (!nextOpenOver) return;

    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await api.submitPrediction(matchId, {
        innings: nextOpenOver.innings,
        over: nextOpenOver.over,
        bucket: selected,
      });
      setSuccess(
        `Locked in "${selected}" for Inn ${nextOpenOver.innings}, Over ${nextOpenOver.over}!`
      );
      onPredicted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit prediction");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="stack">
      <div
        style={{
          padding: "0.85rem",
          borderRadius: 12,
          background: "var(--surface-2)",
          border: "1px solid var(--border)",
        }}
      >
        <div className="row" style={{ justifyContent: "space-between" }}>
          <strong style={{ fontSize: "0.9rem" }}>
            {nextOpenOver
              ? `Predict Inn ${nextOpenOver.innings} · Over ${nextOpenOver.over}`
              : "Predictions Closed"}
          </strong>
          <span className="badge badge-accent">10 exact · 3 next</span>
        </div>
        <p className="muted" style={{ fontSize: "0.78rem", margin: "0.3rem 0 0" }}>
          Pick the runs bucket before the over starts. Locks automatically on ball 1.
        </p>

        {error && (
          <div className="alert alert-error" role="alert" style={{ marginTop: "0.6rem" }}>
            {error}
          </div>
        )}
        {success && (
          <div className="alert alert-success" role="status" style={{ marginTop: "0.6rem" }}>
            {success}
          </div>
        )}

        <div className="bucket-grid" role="group" aria-label="Runs bucket choices">
          {BUCKETS.map((b) => (
            <button
              key={b}
              type="button"
              className={`bucket-btn ${selected === b ? "selected" : ""}`}
              onClick={() => setSelected(b)}
              disabled={!nextOpenOver || Boolean(alreadyPredicted)}
              aria-pressed={selected === b}
            >
              {b} runs
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-primary"
          style={{ width: "100%" }}
          disabled={submitting || !nextOpenOver || Boolean(alreadyPredicted)}
          onClick={handleSubmit}
        >
          {!user
            ? "Log in to predict"
            : !nextOpenOver
              ? "No open over right now"
              : alreadyPredicted
                ? "Prediction submitted for this over"
                : submitting
                  ? "Submitting..."
                  : `Lock "${selected}" prediction`}
        </button>
      </div>

      {user && myPredictions.length > 0 && (
        <div>
          <h3 style={{ margin: "0 0 0.45rem", fontSize: "0.86rem" }}>Your Picks</h3>
          <table className="table tabular">
            <thead>
              <tr>
                <th>Over</th>
                <th>Pick</th>
                <th>Actual</th>
                <th>Pts</th>
              </tr>
            </thead>
            <tbody>
              {myPredictions.map((p) => (
                <tr key={p.id}>
                  <td>
                    I{p.innings}·O{p.overNumber}
                  </td>
                  <td>{p.bucket}</td>
                  <td>
                    {p.actualRuns !== null ? `${p.actualRuns} (${p.actualBucket})` : "Live..."}
                  </td>
                  <td style={{ color: p.pointsAwarded ? "var(--accent)" : "var(--muted)" }}>
                    {p.pointsAwarded !== null ? `+${p.pointsAwarded}` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div>
        <h3 style={{ margin: "0 0 0.45rem", fontSize: "0.86rem" }}>Live Leaderboard</h3>
        {leaderboard.length === 0 ? (
          <div className="empty-state" style={{ padding: "0.9rem" }}>
            No predictions scored yet. Be the first on the board!
          </div>
        ) : (
          <table className="table tabular" aria-label="Prediction leaderboard">
            <thead>
              <tr>
                <th>#</th>
                <th>Fan</th>
                <th>Exact</th>
                <th>Pts</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((e) => (
                <tr key={e.userId}>
                  <td>{e.rank}</td>
                  <td>{e.userName}</td>
                  <td>{e.exactHits}</td>
                  <td>
                    <strong style={{ color: "var(--accent)" }}>{e.points}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
