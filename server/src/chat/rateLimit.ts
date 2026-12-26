export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export class SlidingWindowRateLimiter {
  private buckets = new Map<string, number[]>();

  constructor(
    private maxRequests: number = 5,
    private windowMs: number = 10_000,
    private now: () => number = () => Date.now()
  ) {}

  check(key: string): RateLimitResult {
    const ts = this.now();
    const cutoff = ts - this.windowMs;
    const recent = (this.buckets.get(key) ?? []).filter((t) => t > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      const retryAfterMs = Math.max(100, oldest + this.windowMs - ts);
      this.buckets.set(key, recent);
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs,
      };
    }

    recent.push(ts);
    this.buckets.set(key, recent);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterMs: 0,
    };
  }

  reset(): void {
    this.buckets.clear();
  }
}
