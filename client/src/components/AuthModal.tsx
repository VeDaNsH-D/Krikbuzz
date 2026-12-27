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
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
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
      setStoredToken(rememberMe ? res.token : res.token);
      if (!rememberMe) {
        sessionStorage.setItem("krikbuzz_ephemeral", "1");
      } else {
        sessionStorage.removeItem("krikbuzz_ephemeral");
      }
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
      className="modal-backdrop auth-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="auth-split-shell">
        <button
          type="button"
          className="auth-close-btn"
          aria-label="Close authentication dialog"
          onClick={onClose}
        >
          ✕
        </button>

        {/* Left cricket artwork panel (split layout inspired by reference) */}
        <div className="auth-art-panel" aria-hidden="true">
          <img
            src="/posters/ind-aus.jpg"
            alt=""
            className="auth-art-bg"
          />
          <div className="auth-art-overlay" />

          <div className="auth-art-center">
            <span className="auth-art-bigtext">LIVE CRICKET</span>
            <div className="auth-art-orb">
              <img src="/brand/krikbuzz-mark.svg" alt="" />
            </div>
          </div>

          <div className="auth-art-copy">
            <h3>Every Ball, In Real Time</h3>
            <p>
              Sub-second live scores, grounded AI commentary, over predictions,
              moderated fan chat, and career stats — all in one stadium.
            </p>
          </div>
        </div>

        {/* Right form + bottom community strip */}
        <div className="auth-right-col">
          <div className="auth-form-card">
            <div className="auth-logo-chip">
              <img src="/brand/krikbuzz-logo.png" alt="Krikbuzz logo" />
            </div>

            <h2 id="auth-modal-title" className="auth-title">
              {mode === "login" ? "Welcome Back" : "Join the Pavilion"}
            </h2>
            <p className="auth-subtitle">
              {mode === "login"
                ? "Sign in to predict overs, chat live, and track your rank."
                : "Create your free fan account in seconds."}
            </p>

            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit}>
              {mode === "signup" && (
                <div className="auth-field">
                  <label htmlFor="auth-name">Display Name</label>
                  <div className="auth-input-wrap">
                    <span className="auth-input-icon" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    </span>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      placeholder="e.g. Aarav"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="auth-email">Email</label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="m22 7-10 6L2 7" />
                    </svg>
                  </span>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="auth-password">Password</label>
                <div className="auth-input-wrap">
                  <span className="auth-input-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="11" width="18" height="11" rx="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {mode === "login" && (
                <div className="auth-meta-row">
                  <label className="auth-remember">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember me</span>
                  </label>
                  <span className="muted" style={{ fontSize: "0.74rem" }}>
                    Admin &amp; fan login
                  </span>
                </div>
              )}

              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign In"
                    : "Create Account"}
              </button>
            </form>

            {googleClientId && (
              <>
                <div className="auth-divider">
                  <span>Or Continue With</span>
                </div>
                <div
                  ref={googleBtnRef}
                  className="auth-google-slot"
                />
              </>
            )}

            <div className="auth-switch-row">
              {mode === "login" ? (
                <>
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    className="auth-switch-link"
                    onClick={() => {
                      setMode("signup");
                      setError(null);
                    }}
                  >
                    Sign up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    className="auth-switch-link"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                    }}
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="auth-proof-strip">
            <div className="auth-flag-stack" aria-hidden="true">
              <img src="/teams/ind.svg" alt="" />
              <img src="/teams/aus.svg" alt="" />
              <img src="/teams/eng.svg" alt="" />
              <img src="/teams/sa.svg" alt="" />
            </div>
            <div>
              <strong>Live Match Centre · Powered by AI</strong>
              <span>Realtime WebSocket feed · 24/7 Demo Match</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
