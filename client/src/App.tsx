import { useCallback, useEffect, useState } from "react";
import {
  api,
  cacheScorecardSnapshot,
  getStoredToken,
  readCachedScorecard,
  setStoredToken,
} from "./api";
import { AdminPanel } from "./components/AdminPanel";
import { AskTab } from "./components/AskTab";
import { AuthModal } from "./components/AuthModal";
import { BallFeed } from "./components/BallFeed";
import {
  ballToCelebration,
  CelebrationBanner,
  type CelebrationEvent,
} from "./components/CelebrationBanner";
import { ChatTab } from "./components/ChatTab";
import { CrowdReactions, type FloatingEmoji } from "./components/CrowdReactions";
import { HomeHero } from "./components/HomeHero";
import { MatchMomentum } from "./components/MatchMomentum";
import { MatchStrip } from "./components/MatchStrip";
import { NewsHub } from "./components/NewsHub";
import { PlayersView } from "./components/PlayersView";
import { PredictionsTab } from "./components/PredictionsTab";
import { Scoreboard } from "./components/Scoreboard";
import { ScorecardTab } from "./components/ScorecardTab";
import { WicketAlertButton } from "./components/WicketAlertButton";
import { useMatchSocket } from "./hooks/useMatchSocket";
import type {
  BallRecord,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  MatchSummary,
  PredictionRecord,
  ScoreSnapshot,
  User,
} from "./types";

type ActiveTab = "feed" | "scorecard" | "predict" | "chat" | "ask";
type AppView = "home" | "match" | "players";
type ThemeMode = "dark" | "light";

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem("krikbuzz_theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // ignore storage errors
  }
  return "dark";
}

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [view, setView] = useState<AppView>("home");
  const [user, setUser] = useState<User | null>(null);
  const [showAuth, setShowAuth] = useState(false);

  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [matchId, setMatchId] = useState<string>("demo");
  const [loadingMatches, setLoadingMatches] = useState(true);
  const [offlineCached, setOfflineCached] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [scorecard, setScorecard] = useState<ScoreSnapshot | null>(null);
  const [balls, setBalls] = useState<BallRecord[]>([]);
  const [loadingBalls, setLoadingBalls] = useState(true);
  const [initialSince, setInitialSince] = useState(0);

  const [tab, setTab] = useState<ActiveTab>("feed");
  const [myPredictions, setMyPredictions] = useState<PredictionRecord[]>([]);
  const [nextOpenOver, setNextOpenOver] = useState<{ innings: 1 | 2; over: number } | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [summaries, setSummaries] = useState<InningsSummary[]>([]);
  const [wicketAlerts, setWicketAlerts] = useState(false);
  const [radioEnabled, setRadioEnabled] = useState(false);
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const [reactionCounts, setReactionCounts] = useState<Record<string, number>>({});
  const [reactionBursts, setReactionBursts] = useState<FloatingEmoji[]>([]);

  const activeMatch = matches.find((m) => m.id === matchId) ?? null;

  useEffect(() => {
    if (!celebration) return;
    const t = window.setTimeout(() => setCelebration(null), 2400);
    return () => window.clearTimeout(t);
  }, [celebration]);

  useEffect(() => {
    if (!radioEnabled && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, [radioEnabled]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("krikbuzz_theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  // Restore session if token exists
  useEffect(() => {
    if (!getStoredToken()) return;
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setStoredToken(null));
  }, []);

  const fetchMatches = useCallback(async (selectId?: string) => {
    try {
      setLoadError(null);
      const res = await api.listMatches();
      setMatches(res.matches);
      setOfflineCached(false);
      if (selectId) {
        setMatchId(selectId);
      } else if (res.matches.length > 0) {
        setMatchId((prev) =>
          res.matches.some((m) => m.id === prev) ? prev : res.matches[0].id
        );
      }
    } catch {
      const cached = readCachedScorecard(matchId);
      if (cached) {
        setMatches([cached]);
        setScorecard(cached.scorecard);
        setOfflineCached(true);
      } else {
        setLoadError("Unable to reach Krikbuzz server right now.");
      }
    } finally {
      setLoadingMatches(false);
    }
  }, [matchId]);

  useEffect(() => {
    void fetchMatches();
  }, [fetchMatches]);

  const fetchPredictions = useCallback(async () => {
    if (!matchId) return;
    try {
      const lb = await api.getLeaderboard(matchId);
      setLeaderboard(lb.leaderboard);
    } catch {
      // non-fatal
    }
    if (!user) {
      setMyPredictions([]);
      return;
    }
    try {
      const mine = await api.getMyPredictions(matchId);
      setMyPredictions(mine.predictions);
      setNextOpenOver(mine.nextOpenOver);
    } catch {
      // non-fatal
    }
  }, [matchId, user]);

  // Load initial snapshot for selected match
  useEffect(() => {
    if (!matchId) return;
    let active = true;
    setLoadingBalls(true);

    const matched = matches.find((m) => m.id === matchId);
    if (matched) {
      setScorecard(matched.scorecard);
      cacheScorecardSnapshot(matched);
    }

    Promise.all([
      api.getBalls(matchId, 0).catch(() => ({ balls: [] as BallRecord[] })),
      api.getChat(matchId).catch(() => ({ messages: [] as ChatMessage[] })),
      api.getLeaderboard(matchId).catch(() => ({ leaderboard: [] as LeaderboardEntry[] })),
      api.getSummaries(matchId).catch(() => ({ summaries: [] as InningsSummary[] })),
    ]).then(([ballRes, chatRes, lbRes, sumRes]) => {
      if (!active) return;
      const allBalls = ballRes.balls;
      const maxSeq = allBalls.reduce((max, b) => Math.max(max, b.seq), 0);
      setInitialSince(maxSeq);
      // Show newest balls first for current cycle
      const latestCycle = matched?.cycleNumber ?? allBalls[allBalls.length - 1]?.cycleNumber ?? 1;
      setBalls(
        allBalls
          .filter((b) => b.cycleNumber === latestCycle)
          .slice(-40)
          .reverse()
      );
      if (allBalls.length > 0) {
        const last = allBalls[allBalls.length - 1];
        setScorecard(last.scoreSnapshot);
      }
      setChatMessages(chatRes.messages);
      setLeaderboard(lbRes.leaderboard);
      setSummaries(sumRes.summaries);
      setLoadingBalls(false);
    });

    return () => {
      active = false;
    };
  }, [matchId, matches.length]);

  useEffect(() => {
    void fetchPredictions();
  }, [fetchPredictions]);

  // Derive next open over client-side too so guests see it cleanly
  useEffect(() => {
    if (!scorecard || !activeMatch) return;
    if (scorecard.status === "completed") {
      setNextOpenOver(null);
      return;
    }
    if (scorecard.status === "innings_break") {
      setNextOpenOver({ innings: 2, over: 1 });
      return;
    }
    const overNum = Math.floor(scorecard.legalBalls / 6) + 1;
    const hasBallInOver =
      scorecard.legalBalls % 6 !== 0 ||
      (scorecard.currentOverBalls.length > 0 &&
        scorecard.currentOverBalls.filter((l) => !l.includes("Wd") && !l.includes("Nb")).length < 6);
    const candidate = hasBallInOver ? overNum + 1 : overNum;
    if (candidate <= activeMatch.oversPerInnings) {
      setNextOpenOver({ innings: scorecard.innings, over: candidate });
    } else if (scorecard.innings === 1) {
      setNextOpenOver({ innings: 2, over: 1 });
    } else {
      setNextOpenOver(null);
    }
  }, [scorecard, activeMatch]);

  const { status: wsStatus } = useMatchSocket(matchId, initialSince, {
    onBall: (ball, snap) => {
      setScorecard(snap);
      setOfflineCached(false);
      setMatches((prev) =>
        prev.map((m) => {
          if (m.id !== matchId) return m;
          const updated = {
            ...m,
            scorecard: snap,
            lastSeq: Math.max(m.lastSeq, ball.seq),
            cycleNumber: ball.cycleNumber,
            status: snap.status,
            resultText: snap.resultText,
          };
          cacheScorecardSnapshot(updated);
          return updated;
        })
      );
      setBalls((prev) => {
        if (prev.some((b) => b.seq === ball.seq)) return prev;
        const sameCycle = prev.filter((b) => b.cycleNumber === ball.cycleNumber);
        return [ball, ...sameCycle].slice(0, 50);
      });
      const celeb = ballToCelebration(ball);
      if (celeb && view === "match") {
        setCelebration(celeb);
        if ((celeb.kind === "wicket" || celeb.kind === "six") && "vibrate" in navigator) {
          try {
            navigator.vibrate(celeb.kind === "wicket" ? [120, 60, 120] : 80);
          } catch {
            // ignore unsupported vibration
          }
        }
      }
      if (
        wicketAlerts &&
        ball.isWicket &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        new Notification(`WICKET! ${snap.battingTeamShort} ${snap.runs}/${snap.wickets}`, {
          body: `${ball.dismissedBatter ?? ball.batter} out (${ball.wicketType ?? "wicket"}) · b ${ball.bowler}`,
          icon: "/brand/krikbuzz-logo.png",
          badge: "/brand/krikbuzz-mark.svg",
          tag: `wicket-${ball.matchId}`,
        });
      }
    },
    onCommentary: (seq, commentary) => {
      setBalls((prev) =>
        prev.map((b) => (b.seq === seq ? { ...b, commentary } : b))
      );
      if (radioEnabled && commentary && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(commentary);
          utter.lang = "en-IN";
          utter.rate = 1.06;
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore speech synthesis errors
        }
      }
    },
    onChat: (msg) => {
      setChatMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg].slice(-100)
      );
    },
    onLeaderboard: (entries) => {
      setLeaderboard(entries);
      if (user) {
        void api
          .getMyPredictions(matchId)
          .then((mine) => setMyPredictions(mine.predictions))
          .catch(() => {});
      }
    },
    onInningsSummary: (summary) => {
      setSummaries((prev) => {
        const filtered = prev.filter(
          (s) => !(s.cycleNumber === summary.cycleNumber && s.innings === summary.innings)
        );
        return [...filtered, summary].sort((a, b) => a.innings - b.innings);
      });
    },
    onMatchReset: (cycleNumber, snap, lastSeq) => {
      setScorecard(snap);
      setBalls([]);
      setSummaries([]);
      setMyPredictions([]);
      setInitialSince(lastSeq);
      setMatches((prev) =>
        prev.map((m) =>
          m.id === matchId
            ? { ...m, cycleNumber, scorecard: snap, status: snap.status, resultText: null }
            : m
        )
      );
    },
    onReaction: (emoji) => {
      setReactionCounts((prev) => ({ ...prev, [emoji]: (prev[emoji] ?? 0) + 1 }));
      const id = Date.now() + Math.random();
      const leftOffset = Math.floor(Math.random() * 54);
      setReactionBursts((prev) => [...prev.slice(-18), { id, emoji, leftOffset }]);
      window.setTimeout(() => {
        setReactionBursts((prev) => prev.filter((b) => b.id !== id));
      }, 2200);
    },
  });

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setMyPredictions([]);
  }

  function jumpToSection(sectionId: string, nextTab?: ActiveTab) {
    if (nextTab) {
      setTab(nextTab);
      setView("match");
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
      return;
    }
    setView("home");
    window.setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  }

  function openLiveMatch(id: string) {
    setMatchId(id);
    setView("match");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="row" style={{ gap: "1.1rem", flexWrap: "nowrap" }}>
            <button
              type="button"
              className="brand brand-btn"
              onClick={() => {
                setView("home");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <img
                src="/brand/krikbuzz-mark.svg"
                alt="Krikbuzz Live logo"
                className="brand-logo-mark"
              />
              <span>Krikbuzz</span>
            </button>

            <nav className="top-nav" aria-label="Primary navigation">
              <button
                type="button"
                className={`top-nav-link ${view === "home" ? "active" : ""}`}
                onClick={() => {
                  setView("home");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                Home
              </button>
              <button
                type="button"
                className={`top-nav-link ${view === "match" ? "active" : ""}`}
                onClick={() => openLiveMatch(matchId)}
              >
                Live Scores
              </button>
              <button
                type="button"
                className="top-nav-link"
                onClick={() => jumpToSection("news-hub")}
              >
                News
              </button>
              <button
                type="button"
                className="top-nav-link"
                onClick={() => jumpToSection("videos-hub")}
              >
                Videos
              </button>
              <button
                type="button"
                className={`top-nav-link ${view === "players" ? "active" : ""}`}
                onClick={() => {
                  setView("players");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                Players
              </button>
              <button
                type="button"
                className="top-nav-link"
                onClick={() => jumpToSection("live-centre", "predict")}
              >
                Predict
              </button>
              <button
                type="button"
                className="top-nav-link"
                onClick={() => jumpToSection("live-centre", "ask")}
              >
                Ask AI
              </button>
            </nav>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-sm theme-toggle-btn"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
            >
              {theme === "dark" ? (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                  <span className="theme-label">Light</span>
                </>
              ) : (
                <>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" />
                  </svg>
                  <span className="theme-label">Dark</span>
                </>
              )}
            </button>
            <WicketAlertButton
              matchId={matchId}
              enabled={wicketAlerts}
              onToggleLocal={setWicketAlerts}
            />
            <span
              className={`conn-pill ${
                wsStatus === "live"
                  ? "live"
                  : wsStatus === "offline"
                    ? "offline"
                    : "reconnecting"
              }`}
              aria-label={`Connection status: ${wsStatus}`}
            >
              <span className="conn-dot" aria-hidden="true" />
              {wsStatus}
            </span>

            {user ? (
              <button type="button" className="btn btn-sm" onClick={handleLogout}>
                {user.name.split(" ")[0]}
                {user.role === "admin" && (
                  <span className="badge badge-admin" style={{ marginLeft: 4 }}>
                    Admin
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setShowAuth(true)}
              >
                Log in
              </button>
            )}
          </div>
        </div>
      </header>

      {view === "home" ? (
        <>
          <HomeHero
            matches={matches}
            activeMatchId={matchId}
            user={user}
            onWatchMatch={openLiveMatch}
            onSelectMatch={setMatchId}
            onOpenLogin={() => setShowAuth(true)}
            onJumpSection={(id) => jumpToSection(id)}
          />

          <MatchStrip
            matches={matches}
            selectedId={matchId}
            onSelect={openLiveMatch}
          />

          <main className="page-container">
            <NewsHub />
          </main>
        </>
      ) : view === "players" ? (
        <main className="page-container">
          <PlayersView />
        </main>
      ) : (
        <>
          <MatchStrip
            matches={matches}
            selectedId={matchId}
            onSelect={(id) => setMatchId(id)}
          />

          <main className="page-container">
            <div style={{ paddingTop: "0.75rem" }}>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => {
                  setView("home");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                ← Back to Home
              </button>
            </div>

            <div id="live-centre" className="layout" style={{ paddingTop: "0.45rem" }}>
              <div className="stack">
                {loadingMatches ? (
                  <div className="card empty-state">Loading live matches...</div>
                ) : loadError && !activeMatch ? (
                  <div className="card">
                    <div className="alert alert-error" role="alert">
                      {loadError}
                    </div>
                    <button type="button" className="btn btn-primary" onClick={() => fetchMatches()}>
                      Retry
                    </button>
                  </div>
                ) : activeMatch && scorecard ? (
                  <>
                    <Scoreboard
                      match={activeMatch}
                      scorecard={scorecard}
                      summaries={summaries}
                      isOfflineCached={offlineCached}
                    />
                    <CrowdReactions
                      matchId={matchId}
                      counts={reactionCounts}
                      bursts={reactionBursts}
                    />
                    <MatchMomentum match={activeMatch} scorecard={scorecard} />
                  </>
                ) : (
                  <div className="card empty-state">No live matches available yet.</div>
                )}

                {user?.role === "admin" && activeMatch && (
                  <AdminPanel
                    match={activeMatch}
                    onMatchesChanged={(selectId) => void fetchMatches(selectId)}
                  />
                )}
              </div>

              <section className="card" aria-label="Match centre panels">
                <div className="tabs tabs-5" role="tablist" aria-label="Match views" style={{ marginBottom: "0.9rem" }}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "feed"}
                    className={`tab-btn ${tab === "feed" ? "active" : ""}`}
                    onClick={() => setTab("feed")}
                  >
                    Feed
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "scorecard"}
                    className={`tab-btn ${tab === "scorecard" ? "active" : ""}`}
                    onClick={() => setTab("scorecard")}
                  >
                    Card
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "predict"}
                    className={`tab-btn ${tab === "predict" ? "active" : ""}`}
                    onClick={() => setTab("predict")}
                  >
                    Predict
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "chat"}
                    className={`tab-btn ${tab === "chat" ? "active" : ""}`}
                    onClick={() => setTab("chat")}
                  >
                    Chat
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "ask"}
                    className={`tab-btn ${tab === "ask" ? "active" : ""}`}
                    onClick={() => setTab("ask")}
                  >
                    Ask AI
                  </button>
                </div>

                <div role="tabpanel">
                  {tab === "feed" && (
                    <BallFeed
                      balls={balls}
                      loading={loadingBalls}
                      radioEnabled={radioEnabled}
                      onToggleRadio={() => setRadioEnabled((v) => !v)}
                    />
                  )}
                  {tab === "scorecard" && (
                    <ScorecardTab
                      matchId={matchId}
                      lastSeq={activeMatch?.lastSeq ?? 0}
                      cycleNumber={scorecard?.cycleNumber ?? 1}
                    />
                  )}
                  {tab === "predict" && (
                    <PredictionsTab
                      matchId={matchId}
                      user={user}
                      nextOpenOver={nextOpenOver}
                      myPredictions={myPredictions}
                      leaderboard={leaderboard}
                      onPredicted={() => void fetchPredictions()}
                      onRequireLogin={() => setShowAuth(true)}
                    />
                  )}
                  {tab === "chat" && (
                    <ChatTab
                      matchId={matchId}
                      user={user}
                      messages={chatMessages}
                      onRequireLogin={() => setShowAuth(true)}
                    />
                  )}
                  {tab === "ask" && <AskTab matchId={matchId} />}
                </div>
              </section>
            </div>

            <NewsHub />
          </main>
        </>
      )}

      <CelebrationBanner event={celebration} />

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onAuthenticated={(u) => {
            setUser(u);
          }}
        />
      )}
    </div>
  );
}
