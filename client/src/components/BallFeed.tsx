import type { BallRecord } from "../types";
import { pillTone } from "./Scoreboard";

interface BallFeedProps {
  balls: BallRecord[];
  loading: boolean;
  radioEnabled: boolean;
  onToggleRadio: () => void;
}

export function BallFeed({
  balls,
  loading,
  radioEnabled,
  onToggleRadio,
}: BallFeedProps) {
  const speechSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  if (loading) {
    return <div className="empty-state">Loading live ball-by-ball feed...</div>;
  }

  return (
    <div>
      {speechSupported && (
        <div className="feed-toolbar">
          <span className="muted" style={{ fontSize: "0.75rem" }}>
            {radioEnabled ? "Reading live commentary aloud" : "Live commentary stream"}
          </span>
          <button
            type="button"
            className={`btn btn-sm ${radioEnabled ? "btn-primary" : ""}`}
            aria-pressed={radioEnabled}
            onClick={onToggleRadio}
          >
            {radioEnabled ? "Radio On" : "Audio Radio"}
          </button>
        </div>
      )}

      {balls.length === 0 ? (
        <div className="empty-state">
          No deliveries bowled yet. Waiting for the next ball...
        </div>
      ) : (
        <div className="feed-list" role="log" aria-label="Ball by ball commentary" aria-live="polite">
          {balls.map((ball) => (
            <article key={ball.seq} className="ball-item">
              <div>
                <span className={`ball-pill ${pillTone(ball.eventLabel)}`}>
                  {ball.eventLabel}
                </span>
                <div className="ball-item-over tabular">{ball.displayOver}</div>
              </div>
              <div>
                <div className="ball-item-title">
                  {ball.bowler} to {ball.batter}
                  {ball.isWicket && ball.wicketType ? ` · OUT (${ball.wicketType})` : ""}
                </div>
                <div className={`ball-item-comm ${ball.commentary ? "" : "pending"}`}>
                  {ball.commentary ?? "Generating AI commentary..."}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
