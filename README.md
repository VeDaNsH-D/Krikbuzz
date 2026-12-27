# Krikbuzz Live

A mobile-first, real-time cricket match centre featuring live WebSocket scoring, AI commentary, over predictions, a live leaderboard, moderated fan chat, grounded match Q&A, trending cricket news & videos, and full international player career profiles.

Built with **React (Vite + TypeScript)**, **Node.js (Express + `ws`, TypeScript)**, **PostgreSQL**, **Upstash Redis Pub/Sub**, and **Gemini (`gemini-3.1-flash-lite`) + Groq (`qwen/qwen3.8-27b`)** for AI features.

---

## Highlights

- **Realtime Scoreboard, Scorecard & Momentum:** WebSocket hub at `/ws?matchId=<id>&since=<seq>` fans out every delivery in under a second with zero-gap, zero-duplicate ordered replay. Includes a full interactive **Scorecard (`Card`)** tab (batting, bowling, extras, fall of wickets), live **Win Probability** bar, and toggleable **Manhattan / Worm** momentum charts.
- **Broadcast Feel & Crowd Atmosphere:** Animated `SIX!`, `FOUR!`, and `WICKET!` celebration flash banners with optional mobile haptics, live **Crowd Reactions** (`🔥 👏 🏏 🎉 😱 💔`) bursting over WebSocket/Redis, and a toggleable **Audio Radio** mode (`SpeechSynthesis`) reading incoming commentary aloud.
- **Accurate Cricket Scoring Engine:** Tracks runs, wickets, **legal balls only** for overs, extras (`wide`, `noball`, `bye`, `legbye`), strike rotation, run rate, required run rate, and fall of wickets.
- **Multi-Format Ball Simulator:** Drives an always-live looping `demo` match (≤ 3s/ball) whose `seq` stays monotonically increasing across match cycles. Supports `SUPER_OVER`, `BLITZ_2`, `MINI_5`, `T10`, `T20`, and `ODI`, four pitch modes (`balanced`, `batting_paradise`, `bowling_minefield`, `thriller`), and scripted admin deliveries (`4`, `6`, `W`, `Wd`).
- **Over Predictions & Live Leaderboard:** Fans predict the runs bucket (`0-5`, `6-10`, `11+`) before an over starts. Predictions lock on the very first ball (including wides/no-balls), enforce one entry per user per over in PostgreSQL, score automatically (`10` exact, `3` adjacent), and broadcast leaderboard updates live.
- **Moderated Fan Chat:** Realtime match chat protected by a sliding-window rate limit (`5 messages / 10s` → HTTP `429`) and two-layer moderation (fast local rules + AI moderation) blocking abusive messages with HTTP `422`.
- **Grounded AI Features:**
  - *Async Ball Commentary:* One crisp line generated per ball strictly from structured delivery data—never blocking the live feed.
  - *Ask the Match (Text + Voice):* Computes authoritative stats from stored match records, refuses out-of-scope questions, and runs a post-generation number-verification guard so no stat is ever invented.
  - *Innings Summaries:* Generates a concise recap with 3 grounded highlights at the end of each innings.
- **Authentication & Roles:** Email/password signup and login (bcrypt + Bearer JWT), **Google OAuth 2.0**, and server-enforced `fan` and `admin` roles.
- **Horizontal Scaling:** Pub/sub adapter runs in-memory locally and switches automatically to Redis (`REDIS_URL`) to synchronize WebSocket hubs across multiple instances.
- **Editorial & Player Discovery:**
  - *Home Showcase:* Auto-scrolling real stadium photography across live matches alongside a horizontal live match strip with official team flags.
  - *AI-Curated News & Videos:* Daily edition pulling real cricket stories & images from ESPNcricinfo, BBC Sport, and Google News RSS plus official videos from YouTube Atom feeds, linking directly to the original sources and refreshing once every 24 hours.
  - *International Players Hub:* Full squads (81 players across `IND`, `AUS`, `ENG`, `SA`, `NZ`, `PAK`, `SL`) with career format splits, SVG format breakdown & recent-form charts, cached Wikimedia portraits, and a **Head-to-Head Player Comparison** duel view.
- **Progressive Web App & UX:** Toggleable Light/Dark mode, responsive mobile-first design, offline scorecard caching, Web Push wicket notifications (VAPID), keyboard navigation, and ARIA live regions.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, TypeScript, Custom CSS (Light/Dark themes), Service Worker PWA |
| Backend | Node.js 20+, Express, `ws`, TypeScript, Zod |
| Database | PostgreSQL (Render Postgres supported with SSL) |
| Realtime Scaling | `ioredis` Pub/Sub (Upstash Redis compatible) with in-memory fallback |
| AI Providers | Google Gemini (`gemini-3.1-flash-lite`) primary, Groq (`qwen/qwen3.8-27b`) fallback with 60s `429` cooldown |
| Auth | JWT Bearer tokens, `bcryptjs`, Google Identity Services (ID token verification) |
| Notifications | `web-push` (VAPID) + browser Notification API |
| Testing | Vitest, Supertest, standalone WebSocket load benchmark |

---

## Local Setup

### 1. Configure environment
Copy `.env.example` to `.env` and fill in your values (never commit `.env`):

```env
PORT=3000
CORS_ORIGIN=http://localhost:5173
DATABASE_URL=postgresql://user:password@host:5432/krikbuzz
DATABASE_SSL=true
JWT_SECRET=replace-with-a-long-random-secret
ADMIN_EMAIL=admin@krikbuzz.live
ADMIN_PASSWORD=change-me-strong-password
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite
GROQ_API_KEY=
GROQ_MODEL=qwen/qwen3.8-27b
GOOGLE_CLIENT_ID=
REDIS_URL=
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@krikbuzz.live
VITE_API_URL=http://localhost:3000
VITE_WS_URL=ws://localhost:3000
```

> **Tip:** When connecting to Render PostgreSQL from your local machine, use the **External Database URL**. Use the **Internal Database URL** when deployed on Render.

### 2. Install & run
```bash
npm install

# Terminal 1 — API, WebSocket hub, auto-migrations, seed & demo simulator
npm run dev:server

# Terminal 2 — React client (http://localhost:5173, proxies /api & /ws to :3000)
npm run dev:client
```

### 3. Multi-instance WebSocket scaling (optional)
With `REDIS_URL` configured, run two API/WS servers pointing at the same Redis instance:

```bash
# Instance 1 (runs simulator)
PORT=3000 INSTANCE_ID=api-1 SIMULATOR_ENABLED=true npm run dev:server

# Instance 2 (serves clients over the same Redis channel)
PORT=3001 INSTANCE_ID=api-2 SIMULATOR_ENABLED=false npm run dev:server
```

Check `GET /api/health/runtime` on either port to confirm `busKind: "redis"` and active `wsConnections`.

---

## API & WebSocket Contract

| Endpoint | Auth | Description |
| --- | --- | --- |
| `GET /api/health` | Public | Health check (`{ "status": "ok" }`) |
| `GET /api/health/runtime` | Public | Instance ID, pub/sub bus mode, and active WS connection count |
| `GET /api/admin/metrics` | Admin | Live RAM, uptime, Ask cache hits, WS count, Gemini/Groq health & cooldowns |
| `POST /api/auth/signup` | Public | `{email, password, name}` → `{token, user}` (assigns `fan` role) |
| `POST /api/auth/login` | Public | `{email, password}` → `{token, user}` |
| `POST /api/auth/google` | Public | `{credential}` → verifies Google ID token and returns `{token, user}` |
| `GET /api/auth/me` | Bearer | Returns the authenticated user |
| `GET /api/auth/config` | Public | Google OAuth availability and client ID |
| `GET /api/matches` | Public | Lists matches with live scorecard snapshots |
| `POST /api/matches` | Admin | Creates a new match in any supported format |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ "balls": [...] }` strictly after `seq`, ordered ascending |
| `WS /ws?matchId=<id>&since=<seq>` | Public | JSON stream; ball messages include `"type": "ball"` and increasing `"seq"` |
| `POST /api/matches/:id/predictions` | Bearer | `{innings, over, bucket}` (`0-5`, `6-10`, `11+`), locked on ball 1 |
| `GET /api/matches/:id/predictions/me` | Bearer | Logged-in user's predictions and next open over |
| `GET /api/matches/:id/leaderboard` | Public | Ranked fan scores (`10` exact, `3` adjacent) |
| `GET /api/matches/:id/chat` | Public | Recent match chat history |
| `POST /api/matches/:id/chat` | Bearer | `{text}` — rate limited (`5 / 10s` → `429`), moderated (`422`) |
| `POST /api/matches/:id/reactions` | Public | `{emoji}` — rate limited (`8 / 5s` → `429`), broadcasts live emoji burst |
| `POST /api/matches/:id/ask` | Public | `{question}` → `{ "answer": "...", "cached": bool }` grounded strictly in stored stats |
| `GET /api/matches/:id/summaries` | Public | Generated AI innings summaries (3 highlights each) |
| `POST /api/matches/:id/simulate` | Admin | Controls delivery, over, pitch mode, auto-loop, and format reset |
| `GET /api/news` | Public | Cached AI-curated trending news brief, stories, and YouTube videos |
| `GET /api/players` | Public | International player directory with team, role, and search filters |
| `GET /api/players/:slug` | Public | Player career profile with cached Wikimedia portrait |
| `GET /api/push/config` | Public | Web Push availability and VAPID public key |
| `POST /api/matches/:id/push/subscribe` | Optional | Registers a browser PushSubscription for wicket alerts |

---

## Testing & Load Benchmark

```bash
npm run typecheck
npm test        # Unit, scoring engine, WS 50-client fan-out, multi-instance, AI guard & contract tests
npm run build

# Benchmark 50 concurrent WebSocket clients against a running server
npm run loadtest:ws -- --url ws://localhost:3000 --matchId demo --clients 50 --waitMs 12000
```

---

## Deployment

- **Backend (Render Web Service):**
  - Build command: `npm install --include=dev && npm run build:server`
  - Start command: `npm run start --workspace=server`
  - Health check path: `/api/health`
  - Set `DATABASE_URL` to your Render Postgres **Internal Database URL** and `CORS_ORIGIN` to your Vercel URL.
- **Frontend (Vercel):**
  - Framework preset: `Vite`, Root Directory: `client`
  - Set `VITE_API_URL=https://<your-render-service>.onrender.com` and `VITE_WS_URL=wss://<your-render-service>.onrender.com`.
  - Add your Vercel URL under **Authorized JavaScript origins** in Google Cloud Console for OAuth.

---

## Test Logins

- **Seeded Admin Account:** Configured via environment variables `ADMIN_EMAIL` and `ADMIN_PASSWORD` (default local email in `.env.example` is `admin@krikbuzz.live`; set your own strong password in `.env` and on Render). Admin access unlocks match creation and `POST /api/matches/:id/simulate`.
- **Fan Accounts:** Use **Sign up** or **Continue with Google** inside the Login modal. Every public signup is automatically assigned the `fan` role server-side.

---

## Feature Status

| Feature | Status | Notes |
| --- | --- | --- |
| Auth & roles (email + Google OAuth) | Complete | Bcrypt, Bearer JWT, server-enforced `fan` / `admin` roles |
| Live scoreboard & sequenced ball feed | Complete | Monotonic `seq`, legal-only overs, extras, strike rotation, run rate |
| WebSocket fan-out & reconnect replay | Complete | Tested with 50 concurrent clients (< 1s) and mid-replay race buffering |
| Multi-format ball simulator | Complete | `SUPER_OVER` to `ODI`, 4 pitch modes, looping `demo` match, admin actions |
| Over predictions & live leaderboard | Complete | Locked on ball 1, DB unique constraint, `10` / `3` scoring, live updates |
| Fan chat, rate limit & moderation | Complete | `5 / 10s` sliding window (`429`), local + AI moderation (`422`) |
| AI ball commentary | Complete | Async, non-blocking, grounded in structured ball JSON only |
| Ask the match (text + voice) | Complete | Facts-only grounding, out-of-scope refusal, number-verification guard |
| Multi-instance Redis Pub/Sub scaling | Complete | `InMemoryEventBus` locally, Upstash `RedisEventBus` via `REDIS_URL` |
| AI innings summaries | Complete | 3 grounded highlights generated automatically at innings end |
| Offline PWA scorecard | Complete | Manifest, Service Worker (network-first HTML/API), cached score fallback |
| Web Push wicket notifications | Complete | VAPID subscription API + browser alerts fallback |
| Home hero, news/videos & players hub | Complete | Real stadium photos, RSS/YouTube AI digest, 81 international players + H2H compare |
| Full scorecard & win probability charts | Complete | Batting/bowling/FOW tab + live Win Probability & Manhattan/Worm SVG charts |
| Crowd reactions, celebrations & radio | Complete | Live WS emoji bursts, `4`/`6`/`W` flash overlays, haptics, `SpeechSynthesis` radio |
| Ask caching & admin telemetry | Complete | `(matchId, lastSeq, question)` cache, smart commentary budget, `/api/admin/metrics` |
| Light / Dark mode toggle | Complete | Persisted in `localStorage` across every view |

---

## AI Usage Log

### Runtime AI (Inside the App)
- **Primary provider:** Google Gemini (`gemini-3.1-flash-lite`) — chosen after live latency benchmarking (`~464ms` per commentary call).
- **Fallback provider:** Groq (`qwen/qwen3.8-27b`) — automatic failover with a 60-second per-provider cooldown on HTTP `429`.
- **Where AI is called:**
  - *Ball commentary:* High-drama balls (`4`, `6`, `W`, `Nb`, end-of-over) always call the LLM; routine balls are paced at max 1 call / 10s with varied grounded fallbacks to stay well within free-tier RPM limits.
  - *Chat moderation:* 1 call per clean chat message after fast local profanity/threat rules pass.
  - *Ask the match:* Cached per `(matchId, lastSeq, normalizedQuestion)` (200 entries) so repeat queries cost 0 calls until the next ball; uncached in-scope questions use computed `MATCH_FACTS` JSON + post-generation number-verification guardrail.
  - *Innings summary:* 1 call per completed innings returning 3 grounded highlights.
  - *Trending news brief:* 1 cached daily edition call every 24 hours selecting the featured story and summarizing fetched ESPNcricinfo, BBC Sport, and Google News headlines.
- **Zero-quota resilience:** Unit and contract tests use offline mock LLM clients; deterministic fallbacks keep every endpoint functional when keys are unset or rate-limited.

### Development AI Usage
- Built iteratively with AI coding assistance (Antigravity / Gemini) for scaffolding, TypeScript modules, test suites, documentation, and UI refinement—with human review at every step, incremental Git commits, manual environment verification (Render Postgres, Upstash Redis, Gemini, Groq, Google OAuth, VAPID), and live browser checks.

---

## Architecture & Trade-offs

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full system diagram, PostgreSQL ER diagram, reconnect replay sequence diagram, anti-hallucination pipeline, engineering trade-offs, and 100,000-fan scaling analysis.
