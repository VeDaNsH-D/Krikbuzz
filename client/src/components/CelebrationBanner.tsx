import type { BallRecord } from "../types";

export interface CelebrationEvent {
  id: number;
  kind: "six" | "four" | "wicket";
  title: string;
  subtitle: string;
}

export function ballToCelebration(ball: BallRecord): CelebrationEvent | null {
  const snap = ball.scoreSnapshot;
  const score = `${snap.battingTeamShort} ${snap.runs}/${snap.wickets} (${snap.overs})`;

  if (ball.isWicket) {
    return {
      id: ball.seq,
      kind: "wicket",
      title: "WICKET!",
      subtitle: `${ball.dismissedBatter ?? ball.batter} out (${ball.wicketType ?? "wicket"}) · ${score}`,
    };
  }
  if (ball.runsOffBat === 6) {
    return {
      id: ball.seq,
      kind: "six",
      title: "MAXIMUM! SIX",
      subtitle: `${ball.batter} launches ${ball.bowler} · ${score}`,
    };
  }
  if (ball.runsOffBat === 4) {
    return {
      id: ball.seq,
      kind: "four",
      title: "FOUR!",
      subtitle: `${ball.batter} finds the boundary · ${score}`,
    };
  }
  return null;
}

export function CelebrationBanner({ event }: { event: CelebrationEvent | null }) {
  if (!event) return null;

  return (
    <div
      key={event.id}
      className={`celebration-toast ${event.kind}`}
      role="status"
      aria-live="assertive"
    >
      <span className="celebration-title">{event.title}</span>
      <span className="celebration-sub">{event.subtitle}</span>
    </div>
  );
}
