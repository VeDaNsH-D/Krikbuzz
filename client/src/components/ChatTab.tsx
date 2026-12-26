import { type FormEvent, useState } from "react";
import { api, ApiError } from "../api";
import type { ChatMessage, User } from "../types";

interface ChatTabProps {
  matchId: string;
  user: User | null;
  messages: ChatMessage[];
  onRequireLogin: () => void;
}

export function ChatTab({ matchId, user, messages, onRequireLogin }: ChatTabProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) return;

    setError(null);
    setSending(true);
    try {
      await api.sendChat(matchId, trimmed);
      setText("");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to send message"
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <div className="chat-list" role="log" aria-label="Live fan chat" aria-live="polite">
        {messages.length === 0 ? (
          <div className="empty-state">
            No messages yet. Kick off the match banter!
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="chat-msg">
              <div className="chat-msg-head">
                <strong style={{ color: "var(--text)" }}>{m.userName}</strong>
                {m.userRole === "admin" && (
                  <span className="badge badge-admin">Admin</span>
                )}
                <span>
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <div>{m.text}</div>
            </div>
          ))
        )}
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <form className="chat-form" onSubmit={handleSend}>
        <label htmlFor="chat-input" className="sr-only">
          Fan chat message
        </label>
        <input
          id="chat-input"
          className="input"
          type="text"
          maxLength={400}
          placeholder={
            user ? "Say something (max 5 msgs / 10s)..." : "Log in to chat with fans"
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={sending}>
          {sending ? "..." : "Send"}
        </button>
      </form>
      <p className="muted" style={{ fontSize: "0.72rem", margin: "0.45rem 0 0" }}>
        AI-moderated chat · Keep it respectful. Abuse is blocked automatically.
      </p>
    </div>
  );
}
