import { Redis } from "ioredis";
import {
  type ChannelHandler,
  InMemoryEventBus,
  type RealtimeEventBus,
} from "./pubsub.js";

export class RedisEventBus implements RealtimeEventBus {
  readonly kind = "redis" as const;
  private pub: Redis;
  private sub: Redis;
  private handlers = new Map<string, Set<ChannelHandler>>();

  constructor(redisUrl: string) {
    this.pub = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });
    this.sub = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });

    this.pub.on("error", (err: Error) => {
      console.warn("[redis:pub] Error:", err.message);
    });
    this.sub.on("error", (err: Error) => {
      console.warn("[redis:sub] Error:", err.message);
    });

    this.sub.on("message", (channel: string, message: string) => {
      const set = this.handlers.get(channel);
      if (!set || set.size === 0) return;
      for (const handler of set) {
        handler(message);
      }
    });
  }

  async connect(): Promise<void> {
    await Promise.all([this.pub.connect(), this.sub.connect()]);
  }

  async publish(channel: string, payload: string): Promise<void> {
    await this.pub.publish(channel, payload);
  }

  async subscribe(
    channel: string,
    handler: ChannelHandler
  ): Promise<() => Promise<void>> {
    let set = this.handlers.get(channel);
    if (!set) {
      set = new Set();
      this.handlers.set(channel, set);
      await this.sub.subscribe(channel);
    }
    set.add(handler);

    return async () => {
      const current = this.handlers.get(channel);
      if (!current) return;
      current.delete(handler);
      if (current.size === 0) {
        this.handlers.delete(channel);
        await this.sub.unsubscribe(channel);
      }
    };
  }

  async close(): Promise<void> {
    this.handlers.clear();
    await Promise.allSettled([this.pub.quit(), this.sub.quit()]);
  }
}

export async function createEventBus(redisUrl: string): Promise<RealtimeEventBus> {
  const trimmed = redisUrl.trim();
  if (!trimmed) {
    return new InMemoryEventBus();
  }

  try {
    const bus = new RedisEventBus(trimmed);
    await bus.connect();
    console.log("[realtime] Connected to Redis pub/sub bus");
    return bus;
  } catch (err) {
    console.warn(
      "[realtime] Could not connect to REDIS_URL, falling back to in-memory bus:",
      err instanceof Error ? err.message : err
    );
    return new InMemoryEventBus();
  }
}
