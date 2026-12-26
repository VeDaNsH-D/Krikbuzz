# Krikbuzz Live

A mobile-first, real-time cricket match centre with AI commentary, over predictions, a live leaderboard, moderated fan chat, and grounded match Q&A.

Built with **React (Vite + TypeScript)**, **Node.js (Express + `ws`, TypeScript)**, **PostgreSQL**, optional **Redis pub/sub** for horizontal WebSocket scaling, and **Gemini (primary) + Groq (fallback)** for AI features.

---

## Features

- **M1 Auth & Roles:** Signup/login with bcrypt + Bearer JWT auth; `fan` and `admin` roles enforced strictly on the server (public signup always creates `fan`).
- **M2 Live Feed & Scorecard:** Every delivery stored with a strict monotonic `seq` per match. Scorecard tracks runs, wickets, **legal balls only** for overs, extras (`wide`, `noball`, `bye`, `legbye`), strike rotation, run rate, required run rate, and fall of wickets.
- **M3 Realtime + Replay:** WebSocket hub at `/ws?matchId=<id>&since=<seq>` fans out every ball in well under 1s and replays missed balls in ascending order before switching seamlessly to live events.
- **M4 Predictions & Leaderboard:** Predict runs buckets (`0-5`, `6-10`, `11+`) before an over starts. Locked on the very first ball (even a wide/no-ball), DB unique constraint prevents double predictions, auto-scored on over completion (`10` exact, `3` adjacent), live leaderboard over WebSocket.
- **M5 Fan Chat:** Realtime match chat with a `5 messages / 10 seconds` sliding-window rate limit (`429`) and two-layer moderation (fast local rules + AI moderation) blocking abuse with HTTP `422`.
- **M6 AI Features:**
  - Async one-line ball commentary generated strictly from structured ball data—**never** blocks the live feed.
  - Grounded *"Ask the match"* computes facts from stored data, refuses out-of-scope questions, and runs a post-generation **number-verification guardrail**.
- **M7 Product Quality:** Mobile-first responsive dark emerald UI (widens to 2-column desktop match centre), loading/empty/error states, ARIA live regions, tabs, and keyboard focus support.
- **Multi-Format Ball Simulator:** Supports `SUPER_OVER`, `BLITZ_2`, `MINI_5`, `T10`, `T20`, and `ODI`, 4 pitch modes (`balanced`, `batting_paradise`, `bowling_minefield`, `thriller`), scripted admin deliveries (`4`, `6`, `W`, `Wd`), and an always-live looping `demo` match (≤ 3s/ball) whose `seq` increases forever across match resets via `cycle_number`.
- **Good-to-have & Bonuses:**
  - **G1:** Redis pub/sub adapter (`REDIS_URL`) to scale WS hubs across 2+ instances.
  - **G2:** AI innings summary with 3 grounded highlights at the end of each innings.
  - **Bonus 1:** Offline-capable PWA (`manifest.webmanifest`, Service Worker, cached scorecard fallback).
  - **Bonus 2:** Voice *"Ask the match"* (Web Speech API).
  - **Bonus 3:** Web Push wicket notifications (VAPID support + browser alerts fallback).

---

## Local Setup

### 1. Configure environment
Copy `.env.example` to `.env` and fill in your values (never commit `.env`):
- `DATABASE_URL` — your Render PostgreSQL connection string (`DATABASE_SSL=true`)
- `JWT_SECRET` — any long random string
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — credentials for the seeded `admin` account
- `GEMINI_API_KEY` and/or `GROQ_API_KEY` — free-tier keys (both optional; deterministic fallbacks keep the app functional even offline or rate-limited)
- `REDIS_URL` — optional (leave blank for single-instance in-memory pub/sub)
- `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` — optional for Web Push (`npx web-push generate-vapid-keys`)

### 2. Install, migrate, and seed
```bash
npm install
npm run db:migrate --workspace=server
npm run db:seed --workspace=server
```
*(The server also runs idempotent migrations & seed automatically on boot when `DATABASE_URL` is set.)*

### 3. Run in development
```bash
# Terminal 1 — API + WebSocket hub + looping demo simulator
npm run dev:server

# Terminal 2 — Mobile-first React client (proxies /api & /ws to :4000)
npm run dev:client
```

### 4. Scaling across 2 instances (G1)
With `REDIS_URL` set in `.env`:
```bash
# Instance 1 (runs simulator)
PORT=4000 INSTANCE_ID=api-1 SIMULATOR_ENABLED=true npm run dev:server

# Instance 2 (connects clients to the same Redis channel)
PORT=4001 INSTANCE_ID=api-2 SIMULATOR_ENABLED=false npm run dev:server
```
Check `GET /api/health/runtime` on each port to confirm `busKind: "redis"` and active `wsConnections`.

---

## Required API & WebSocket Contract

| Endpoint | Auth | Notes |
| --- | --- | --- |
| `GET /api/health` | Public | Returns `{ "status": "ok" }` |
| `POST /api/auth/signup` | Public | `{email, password, name}` → `{token, user}` (always role `fan`) |
| `POST /api/auth/login` | Public | `{email, password}` → `{token, user}` |
| `GET /api/matches` | Public | Lists matches with live scorecard snapshots |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ "balls": [...] }` strictly after `seq`, ordered ascending |
| `WS /ws?matchId=<id>&since=<seq>` | Public | JSON messages with `"type": "ball"` and increasing integer `"seq"` |
| `POST /api/matches/:id/predictions` | Bearer | `{innings, over, bucket}` (`0-5`, `6-10`, `11+`), locked on ball 1 |
| `GET /api/matches/:id/leaderboard` | Public | Ranked fan scores (`10` exact, `3` adjacent) |
| `POST /api/matches/:id/chat` | Bearer | `{text}`, rate limited (`5 / 10s` → `429`), moderated (`422` on abuse) |
| `POST /api/matches/:id/ask` | Public | `{question}` → `{ "answer": "..." }` grounded strictly in stored stats |
| `POST /api/matches/:id/simulate` | Admin | Triggers delivery/over/auto/reset/pitch-mode changes (`403` for fans) |

Additional endpoints: `GET /api/auth/me`, `GET /api/matches/meta/options`, `POST /api/matches` (admin), `GET /api/matches/:id/simulator`, `GET /api/matches/:id/predictions/me`, `GET /api/matches/:id/chat`, `GET /api/matches/:id/summaries`, `GET /api/push/config`, `POST /api/matches/:id/push/subscribe`, `GET /api/health/runtime`.

---

## Tests & Load Benchmark

```bash
npm run typecheck
npm test        # Unit, engine, WS 50-client, multi-instance, AI guard, and full contract tests
npm run build

# Benchmark 50 concurrent WebSocket clients against a running server
npm run loadtest:ws -- --url ws://localhost:4000 --matchId demo --clients 50 --waitMs 10000
```

---

## Walkthrough Notes

### 1. How a reconnecting fan gets missed balls (zero gaps, zero duplicates)
Each ball gets a monotonically increasing integer `seq` inside a Postgres transaction (`SELECT last_seq ... FOR UPDATE`). When the `demo` match finishes and loops forever, `cycle_number` increments to reset the scoreboard while `seq` keeps rising.

When a client reconnects to `/ws?matchId=<id>&since=<lastSeq>`:
1. The server registers the socket in the match room **and** sets `replaying = true` **before** querying the database.
2. Any live ball published while the DB query is in flight is pushed into that socket's temporary `buffer` instead of going straight out-of-order.
3. All stored balls with `seq > since` are sent in ascending `seq` order while tracking `highestSentSeq`.
4. The temporary `buffer` is drained, skipping any ball with `seq <= highestSentSeq` (deduplication) and forwarding newer ones.
5. `replaying` flips to `false` and the client receives live updates directly.

### 2. How we stop the AI from inventing stats
1. **Deterministic facts extraction:** `buildGroundedFacts()` computes every batter/bowler figure, top scorer, extras, fall of wickets, and over runs directly from our stored match state and ball records.
2. **Scope/refusal gate:** Out-of-scope questions (weather, historical stats, career averages, future predictions, ticket prices, ball speed) are refused immediately before calling an LLM.
3. **Strict grounding prompt:** Only the computed `MATCH_FACTS` JSON is sent, with explicit refusal instructions.
4. **Post-generation number-verification guard:** `verifyNumbersGrounded()` parses every number in the LLM's reply and rejects the answer if any number does not exist in `MATCH_FACTS`, falling back to a deterministic fact-computed response.
5. **Async commentary:** Ball commentary receives only that ball's structured JSON and runs *after* the live ball WS broadcast, so AI latency never slows down the feed.

### 3. What breaks first at 100,000 concurrent fans
1. **Single-node WebSocket fan-out & memory:** 100k open sockets exhaust one Node process's event-loop serialization time and OS file descriptors. *Fix:* Run horizontally scaled WS edge pods behind a load balancer using Redis pub/sub (already abstracted via `RealtimeEventBus`), pre-serialize each ball JSON string **once** per publish instead of per socket, and add sticky-less L4/L7 balancing or a dedicated edge fan-out layer (e.g., Centrifugo/Ably/Cloudflare Durable Objects).
2. **Database reads on reconnect storms:** If a cellular blip drops 20k fans at once, 20k simultaneous `GET /balls?since=...` queries will saturate Render Postgres's small connection pool. *Fix:* Serve recent balls (`seq > N`) from a Redis sorted set / ring buffer cache (or read replicas) with jittered exponential backoff on client reconnects.
3. **LLM rate limits & cost under fan chat / Q&A spikes:** Thousands of fans asking identical questions ("top scorer?") or spamming chat hit Gemini/Groq free-tier RPM limits. *Fix:* Cache `"Ask the match"` answers keyed by `(matchId, seq, normalizedQuestion)`, run fast local moderation before calling LLMs, and queue commentary once per ball (already 1 call per ball regardless of viewer count).
4. **Postgres write/row-lock contention on leaderboards & predictions:** Heavy prediction submissions on ball 0.5 contend on indexes. *Fix:* Keep writes minimal (partition/index carefully), compute leaderboard rollups incrementally into a Redis Sorted Set (`ZINCRBY`) on over settlement instead of running full `GROUP BY` scans on every GET.
