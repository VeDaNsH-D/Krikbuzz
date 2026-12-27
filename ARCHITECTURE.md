# Krikbuzz Live — Architecture

This document covers the high-level system architecture, data model, realtime replay protocol, AI grounding pipeline, engineering trade-offs, and scaling plan for **Krikbuzz Live**.

---

## System Architecture

```mermaid
flowchart LR
    Client["React PWA Client\n(Vercel · Vite · SW)"]
    API["Node.js API Server\n(Express · TypeScript)"]
    WSHub["WebSocket Hub\n(/ws?matchId&since)"]
    Sim["Ball Simulator\n(always-live demo loop)"]
    DB[("PostgreSQL\n(Render Postgres)")]
    Redis[("Redis Pub/Sub\n(Upstash · optional)")]
    Gemini["Gemini API\n(gemini-3.1-flash-lite)"]
    Groq["Groq API\n(qwen/qwen3.8-27b)"]
    Feeds["Public Feeds\n(ESPNcricinfo · BBC · Google News · YouTube · Wikipedia)"]
    Push["Web Push Services\n(VAPID)"]

    Client -- "REST (HTTPS + Bearer JWT)" --> API
    Client <-- "WebSocket (WSS)" --> WSHub
    API --> DB
    Sim -- "Transactional ball writes" --> DB
    Sim -- "Immediate publish" --> Redis
    API -- "Chat & leaderboard events" --> Redis
    Redis -- "Fan-out to all instances" --> WSHub
    Sim -. "Async commentary & summary" .-> Gemini
    API -. "Moderation & Ask Q&A" .-> Gemini
    Gemini -. "429 cooldown / fallback" .-> Groq
    API -. "Cached 24h (daily)" .-> Feeds
    Sim -. "Async wicket alerts" .-> Push
```

### Multi-instance fan-out
The API and WebSocket hub communicate exclusively through the `RealtimeEventBus` interface (`server/src/realtime/pubsub.ts`):
- Single-instance mode (no `REDIS_URL`): `InMemoryEventBus` delivers events locally in sub-millisecond time.
- Scaled mode (`REDIS_URL` set): `RedisEventBus` (`ioredis` pub/sub) fans out balls, commentary, chat, leaderboards, innings summaries, and match resets across any number of API/WS instances (`GET /api/health/runtime` reports `busKind` and `wsConnections`).

---

## Data Model

PostgreSQL is the single source of truth for users, matches, sequenced deliveries, predictions, chat, innings summaries, and Web Push subscriptions (`server/src/db/schema.ts`).

```mermaid
erDiagram
    users ||--o{ predictions : places
    users ||--o{ chat_messages : posts
    users ||--o{ push_subscriptions : owns
    matches ||--o{ balls : records
    matches ||--o{ predictions : scores
    matches ||--o{ chat_messages : hosts
    matches ||--o{ innings_summaries : summarizes
    matches ||--o{ push_subscriptions : notifies

    users {
        uuid id PK
        text email UK
        text password_hash
        text name
        text role "fan | admin"
        timestamptz created_at
    }

    matches {
        text id PK "e.g. demo"
        text title
        text format "SUPER_OVER..ODI"
        int overs_per_innings
        text status "scheduled|live|innings_break|completed"
        int current_innings
        int last_seq "monotonic forever"
        int cycle_number "increments on demo loop"
        jsonb state "live match snapshot"
        boolean is_demo
    }

    balls {
        bigserial id PK
        text match_id FK
        int seq "UNIQUE(match_id, seq)"
        int cycle_number
        int innings
        int over_number "1-indexed"
        int ball_in_over
        text display_over
        text batter
        text bowler
        int runs_off_bat
        int extras
        text extra_type "wide|noball|bye|legbye"
        int total_runs
        boolean is_legal
        boolean is_wicket
        text event_label
        text commentary "populated async"
        jsonb score_snapshot
    }

    predictions {
        uuid id PK
        text match_id FK
        int cycle_number
        uuid user_id FK
        int innings
        int over_number
        text bucket "0-5 | 6-10 | 11+"
        int actual_runs
        text actual_bucket
        int points_awarded "10 | 3 | 0"
        timestamptz settled_at
    }

    chat_messages {
        uuid id PK
        text match_id FK
        uuid user_id FK
        text user_name
        text user_role
        text text
        timestamptz created_at
    }

    innings_summaries {
        uuid id PK
        text match_id FK
        int cycle_number
        int innings
        text team
        text summary
        jsonb highlights "array of 3 strings"
        jsonb stats
    }

    push_subscriptions {
        uuid id PK
        text match_id FK
        uuid user_id FK
        text endpoint UK
        text p256dh
        text auth
    }
```

### Key Integrity Constraints
- **`UNIQUE (match_id, seq)`** on `balls` paired with `SELECT last_seq FROM matches WHERE id = $1 FOR UPDATE` guarantees strict gapless ascending sequence numbers per match.
- **`cycle_number` separation:** When the always-live `demo` match finishes and loops back to `0/0 (0.0)`, `cycle_number` increments while `seq` **never resets**. Clients tracking `lastSeq` continue receiving strictly increasing `seq` values across infinite loops.
- **`UNIQUE (match_id, cycle_number, user_id, innings, over_number)`** on `predictions` guarantees one prediction per fan per over even under concurrent race conditions.
- **`CHECK (role IN ('fan', 'admin'))`** and **`CHECK (bucket IN ('0-5', '6-10', '11+'))`** enforce domain invariants at the database layer.

---

## Reconnect Replay Flow (Zero Gaps, Zero Duplicates)

```mermaid
sequenceDiagram
    participant C as Client (lastSeq = 12)
    participant WS as MatchWebSocketHub
    participant Bus as Pub/Sub Bus
    participant DB as PostgreSQL

    C->>WS: Connect /ws?matchId=demo&since=12
    WS->>WS: Register socket in room\nwith replaying = true, buffer = []
    WS->>DB: SELECT * FROM balls WHERE match_id='demo' AND seq > 12 ORDER BY seq ASC
    Note over Bus,WS: Live ball #15 arrives mid-query
    Bus-->>WS: ball seq=15
    WS->>WS: Append ball #15 to socket buffer
    DB-->>WS: Returns balls #13, #14, #15
    WS->>C: Send ball #13 (highestSentSeq = 13)
    WS->>C: Send ball #14 (highestSentSeq = 14)
    WS->>C: Send ball #15 (highestSentSeq = 15)
    WS->>WS: Drain buffer: skip seq=15 (already sent!)
    WS->>WS: Set replaying = false
    WS->>C: replay_complete { replayedCount: 3, lastSeq: 15 }
    Bus-->>WS: Live ball #16
    WS->>C: Send ball #16 directly
```

Registering and buffering **before** the DB query eliminates the classic race condition where a delivery lands between reading history and subscribing to live updates.

---

## AI Grounding & Guardrails

1. **Non-blocking Commentary:** `wsHub.publishBall(ball)` always runs *first*. Commentary generation runs asynchronously afterward, receives only the single delivery's structured JSON, writes `balls.commentary`, and pushes a `commentary` patch message.
2. **Authoritative Fact Extraction (`Ask the Match`):** `buildGroundedFacts()` computes exact totals, run rates, top scorer, top wicket-taker, extras, and fall of wickets from stored state/balls.
3. **Out-of-Scope Refusal Gate:** Questions about weather, career stats, historical records, ticket prices, ball speed, or future winners are refused immediately without calling an LLM.
4. **Post-Generation Number Verification:** `verifyNumbersGrounded()` parses every number in the LLM output and rejects the reply if any figure does not exist in `MATCH_FACTS`, falling back to a deterministic fact-computed response.
5. **Multi-Provider Resilience & Budget Control:** Calls Gemini (`gemini-3.1-flash-lite`) first, applies a 60-second cooldown on HTTP `429`, fails over automatically to Groq (`qwen/qwen3.8-27b`), caches `"Ask the match"` responses by `(matchId, lastSeq, normalizedQuestion)`, paces routine commentary calls (always calling LLM for `4`, `6`, `W`, `Nb`, and end-of-over), and exposes live provider telemetry on `GET /api/admin/metrics`.

---

## Key Trade-offs

| Decision | Chosen Approach | Alternative | Why |
| --- | --- | --- | --- |
| Demo match looping | Increment `cycle_number`, keep `seq` rising forever | Reset `seq` back to `1` | Keeps `/balls?since=<seq>` and WS replay invariants valid across infinite loops |
| WS + REST topology | Single Node service hosting Express + `ws` behind Redis Pub/Sub abstraction | Separate microservice from day 1 | Simpler Render deployment and fast 50-client fan-out while staying horizontally scalable via `REDIS_URL` |
| Match state storage | Full `state` JSONB snapshot + normalized `balls` table | Recompute scorecard from all balls on every GET | Fast O(1) scorecard reads; `computeScoreSummaryFromBalls()` verifies accuracy independently |
| Chat rate limiter | In-memory sliding window (`5 / 10s`) per `(matchId, userId)` | Redis Lua rate limiter | Zero network latency on single-instance free tier; trade-off is per-instance limits when horizontally scaled |
| Leaderboard queries | SQL aggregate query on `predictions` joined to `users` | Redis Sorted Set (`ZINCRBY`) | Always strongly consistent with DB transactions; fine for hundreds/thousands of users |
| Google OAuth verification | Google's official `tokeninfo` REST endpoint with `iss`, `aud`, and `email_verified` checks | `google-auth-library` SDK | Zero extra runtime dependency and clean testable verifier interface |
| Team flags & hero photos | Cached locally under `client/public/` | Hotlinking third-party CDNs | Instant loads, zero CORS/hotlink failures, and full offline PWA compatibility |
| News & player portraits | Public RSS/Atom feeds + Wikimedia REST summary API with in-memory TTL cache | Paid sports/news APIs | Zero extra API keys, real fresh content with original source links |
| Service Worker caching | Network-first for HTML & `/api/matches`, cache-first for static assets, disabled in dev | Global cache-first | Preserves offline scorecard support without trapping users on stale UI bundles |

---

## What Breaks First at 100,000 Concurrent Fans

1. **Single-node WebSocket memory & serialization:** 100k open sockets exhaust one Node process's CPU and OS file descriptors.
   - *Mitigation:* Scale stateless WS edge pods behind a load balancer over Redis Pub/Sub (already abstracted by `RealtimeEventBus`), pre-serialize each ball JSON string once per broadcast, or offload fan-out to a dedicated edge service.
2. **Reconnect storm hitting PostgreSQL:** A brief cellular drop affecting 20k fans triggers 20k simultaneous `getBallsSince()` queries against Postgres's small connection pool.
   - *Mitigation:* Serve recent deliveries (`seq > N`) from a Redis ring buffer/sorted set cache (or read replicas) and use jittered exponential backoff on client reconnects.
3. **LLM rate limits during traffic spikes:** Thousands of fans asking similar questions or chatting simultaneously hit free-tier RPM caps.
   - *Mitigation:* Cache `"Ask the match"` responses by `(matchId, lastSeq, normalizedQuestion)`, run local profanity rules before calling AI moderation, and keep commentary strictly at one call per ball regardless of viewer count.
4. **Database contention on leaderboards:** Heavy prediction volume right before an over locks causes repeated `GROUP BY` scans on `/leaderboard`.
   - *Mitigation:* Move rolling scores to a Redis Sorted Set (`ZINCRBY`) updated during over settlement.
