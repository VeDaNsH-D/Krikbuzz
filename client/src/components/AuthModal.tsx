import { type FormEvent, useState } from "react";
import { api, ApiError, setStoredToken } from "../api";
import type { User } from "../types";

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}

export function AuthModal({ onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === "signup"
          ? await api.signup({ name, email, password })
          : await api.login({ email, password });
      setStoredToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="row" style={{ justifyContent: "space-between", marginBottom: "0.75rem" }}>
          <h2 id="auth-modal-title" style={{ margin: 0, fontSize: "1.15rem" }}>
            {mode === "login" ? "Log in to Krikbuzz" : "Join Krikbuzz Live"}
          </h2>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            aria-label="Close authentication dialog"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="tabs" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: "0.9rem" }}>
          <button
            type="button"
            className={`tab-btn ${mode === "login" ? "active" : ""}`}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
          >
            Log in
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === "signup" ? "active" : ""}`}
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
          >
            Sign up
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form className="stack" onSubmit={handleSubmit}>
          {mode === "signup" && (
            <div>
              <label htmlFor="auth-name" className="muted" style={{ fontSize: "0.78rem" }}>
                Display name
              </label>
              <input
                id="auth-name"
                className="input"
                type="text"
                required
                placeholder="e.g. Aarav"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="muted" style={{ fontSize: "0.78rem" }}>
              Email
            </label>
            <input
              id="auth-email"
              className="input"
              type="email"
              required
              autoComplete="email"
              placeholder="fan@krikbuzz.live"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="muted" style={{ fontSize: "0.78rem" }}>
              Password
            </label>
            <input
              id="auth-password"
              className="input"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder="Min 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}
