import { type FormEvent, useEffect, useRef, useState } from "react";
import { api, ApiError, setStoredToken } from "../api";
import type { User } from "../types";

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: { theme?: string; size?: string; width?: number; text?: string; shape?: string }
  ): void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}

function loadGoogleScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load Google script")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google script"));
    document.head.appendChild(script);
  });
}

export function AuthModal({ onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getAuthConfig()
      .then((cfg) => {
        if (active && cfg.googleEnabled && cfg.googleClientId) {
          setGoogleClientId(cfg.googleClientId);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;
    let active = true;

    loadGoogleScript()
      .then(() => {
        if (!active || !googleBtnRef.current || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response) => {
            if (!response.credential) {
              setError("Google did not return a sign-in token.");
              return;
            }
            setError(null);
            setLoading(true);
            try {
              const res = await api.loginWithGoogle(response.credential);
              setStoredToken(res.token);
              onAuthenticated(res.user);
              onClose();
            } catch (err) {
              setError(
                err instanceof ApiError ? err.message : "Google sign-in failed"
              );
            } finally {
              setLoading(false);
            }
          },
        });
        googleBtnRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: "filled_black",
          size: "large",
          width: 320,
          text: "continue_with",
          shape: "pill",
        });
      })
      .catch(() => {
        // Ignore script load error when offline
      });

    return () => {
      active = false;
    };
  }, [googleClientId, onAuthenticated, onClose]);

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
          <div className="row" style={{ gap: "0.55rem" }}>
            <img
              src="/brand/krikbuzz-logo.png"
              alt="Krikbuzz logo"
              className="auth-brand-logo"
            />
            <h2 id="auth-modal-title" style={{ margin: 0, fontSize: "1.1rem" }}>
              {mode === "login" ? "Log in to Krikbuzz" : "Join Krikbuzz Live"}
            </h2>
          </div>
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

        {googleClientId && (
          <>
            <div
              ref={googleBtnRef}
              style={{
                display: "flex",
                justifyContent: "center",
                minHeight: 42,
              }}
            />
            <div
              className="muted"
              style={{
                textAlign: "center",
                fontSize: "0.72rem",
                margin: "0.75rem 0",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              or continue with email
            </div>
          </>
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
