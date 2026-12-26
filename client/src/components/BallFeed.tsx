import type { BallRecord } from "../types";
import { pillTone } from "./Scoreboard";

interface BallFeedProps {
  balls: BallRecord[];
  loading: boolean;
}

export function BallFeed({ balls, loading }: BallFeedProps) {
  if (loading) {
    return <div className="empty-state">Loading live ball-by-ball feed...</div>;
  }

  if (balls.length === 0) {
    return (
      <div className="empty-state">
        No deliveries bowled yet. Waiting for the next ball...
      </div>
    );
  }

  return (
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
  );
}
