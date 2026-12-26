export interface RealtimeEnvelope {
  channel: string;
  payload: string;
  originId?: string;
}

export type ChannelHandler = (payload: string) => void;

export interface RealtimeEventBus {
  readonly kind: "memory" | "redis";
  publish(channel: string, payload: string): Promise<void>;
  subscribe(channel: string, handler: ChannelHandler): Promise<() => Promise<void>>;
  close(): Promise<void>;
}

export class InMemoryEventBus implements RealtimeEventBus {
  readonly kind = "memory" as const;
  private channels = new Map<string, Set<ChannelHandler>>();

  async publish(channel: string, payload: string): Promise<void> {
    const handlers = this.channels.get(channel);
    if (!handlers || handlers.size === 0) return;
    for (const handler of handlers) {
      handler(payload);
    }
  }

  async subscribe(channel: string, handler: ChannelHandler): Promise<() => Promise<void>> {
    let handlers = this.channels.get(channel);
    if (!handlers) {
      handlers = new Set();
      this.channels.set(channel, handlers);
    }
    handlers.add(handler);

    return async () => {
      const set = this.channels.get(channel);
      if (!set) return;
      set.delete(handler);
      if (set.size === 0) {
        this.channels.delete(channel);
      }
    };
  }

  async close(): Promise<void> {
    this.channels.clear();
  }
}
