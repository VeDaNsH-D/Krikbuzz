import * as webpushMod from "web-push";
import { env } from "../config/env.js";
import type { BallRecord } from "../cricket/types.js";
import { query } from "../db/pool.js";

const webpush: typeof webpushMod =
  (webpushMod as unknown as { default?: typeof webpushMod }).default ?? webpushMod;

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PushSubscriptionRecord {
  id: string;
  matchId: string;
  userId: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushStore {
  upsert(input: {
    matchId: string;
    userId: string | null;
    endpoint: string;
    p256dh: string;
    auth: string;
  }): Promise<void>;
  remove(endpoint: string): Promise<void>;
  listByMatch(matchId: string): Promise<PushSubscriptionRecord[]>;
}

export class PostgresPushStore implements PushStore {
  async upsert(input: {
    matchId: string;
    userId: string | null;
    endpoint: string;
    p256dh: string;
    auth: string;
  }): Promise<void> {
    await query(
      `INSERT INTO push_subscriptions (match_id, user_id, endpoint, p256dh, auth)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (endpoint) DO UPDATE
       SET match_id = EXCLUDED.match_id,
           user_id = EXCLUDED.user_id,
           p256dh = EXCLUDED.p256dh,
           auth = EXCLUDED.auth`,
      [input.matchId, input.userId, input.endpoint, input.p256dh, input.auth]
    );
  }

  async remove(endpoint: string): Promise<void> {
    await query(`DELETE FROM push_subscriptions WHERE endpoint = $1`, [endpoint]);
  }

  async listByMatch(matchId: string): Promise<PushSubscriptionRecord[]> {
    const res = await query<{
      id: string;
      match_id: string;
      user_id: string | null;
      endpoint: string;
      p256dh: string;
      auth: string;
    }>(`SELECT * FROM push_subscriptions WHERE match_id = $1`, [matchId]);
    return res.rows.map((r) => ({
      id: r.id,
      matchId: r.match_id,
      userId: r.user_id,
      endpoint: r.endpoint,
      p256dh: r.p256dh,
      auth: r.auth,
    }));
  }
}

export class WicketPushService {
  private configured: boolean;

  constructor(private store: PushStore) {
    this.configured = Boolean(env.vapidPublicKey && env.vapidPrivateKey);
    if (this.configured) {
      webpush.setVapidDetails(
        env.vapidSubject,
        env.vapidPublicKey,
        env.vapidPrivateKey
      );
    }
  }

  isEnabled(): boolean {
    return this.configured;
  }

  getPublicKey(): string | null {
    return this.configured ? env.vapidPublicKey : null;
  }

  async subscribe(
    matchId: string,
    userId: string | null,
    sub: PushSubscriptionPayload
  ): Promise<void> {
    await this.store.upsert({
      matchId,
      userId,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    });
  }

  async unsubscribe(endpoint: string): Promise<void> {
    await this.store.remove(endpoint);
  }

  async notifyWicket(ball: BallRecord): Promise<number> {
    if (!this.configured || !ball.isWicket) return 0;

    const subs = await this.store.listByMatch(ball.matchId);
    if (subs.length === 0) return 0;

    const snap = ball.scoreSnapshot;
    const payload = JSON.stringify({
      title: `WICKET! ${snap.battingTeamShort} ${snap.runs}/${snap.wickets} (${snap.overs})`,
      body: `${ball.dismissedBatter ?? ball.batter} out (${ball.wicketType ?? "wicket"}) · b ${ball.bowler}`,
      matchId: ball.matchId,
      seq: ball.seq,
    });

    let sent = 0;
    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload
          );
          sent += 1;
        } catch (err) {
          const statusCode = (err as { statusCode?: number }).statusCode;
          // Auto-prune expired browser endpoints
          if (statusCode === 404 || statusCode === 410) {
            await this.store.remove(sub.endpoint);
          }
        }
      })
    );
    return sent;
  }
}
