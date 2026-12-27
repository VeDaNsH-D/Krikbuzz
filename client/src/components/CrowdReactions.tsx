import { api } from "../api";

const REACTIONS = ["🔥", "👏", "🏏", "🎉", "😱", "💔"];

export interface FloatingEmoji {
  id: number;
  emoji: string;
  leftOffset: number;
}

interface CrowdReactionsProps {
  matchId: string;
  counts: Record<string, number>;
  bursts: FloatingEmoji[];
}

export function CrowdReactions({ matchId, counts, bursts }: CrowdReactionsProps) {
  function handleReact(emoji: string) {
    void api.sendReaction(matchId, emoji).catch(() => {});
  }

  return (
    <>
      <div className="reaction-bar" role="group" aria-label="Live crowd reactions">
        <span className="reaction-label">Crowd</span>
        <div className="reaction-btns">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="reaction-btn"
              aria-label={`React with ${emoji}`}
              onClick={() => handleReact(emoji)}
            >
              <span>{emoji}</span>
              {(counts[emoji] ?? 0) > 0 && (
                <small className="tabular">{counts[emoji]}</small>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Non-blocking floating emoji stream */}
      <div className="reaction-stage" aria-hidden="true">
        {bursts.map((b) => (
          <span
            key={b.id}
            className="floating-emoji"
            style={{ right: `${18 + b.leftOffset}px` }}
          >
            {b.emoji}
          </span>
        ))}
      </div>
    </>
  );
}
