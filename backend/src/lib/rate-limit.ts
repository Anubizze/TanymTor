interface Entry { count: number; resetAt: number }
const MAX_KEYS = 20_000;

/** In-memory limiter: enough for one server process, resets on restart. */
export class RateLimiter {
  private entries = new Map<string, Entry>();
  constructor(private limit: number, private windowMs: number) {}

  /** Counts an attempt before the work starts, so parallel guesses cannot slip through. Returns seconds to wait or 0. */
  take(key: string, now = Date.now()): number {
    let entry = this.entries.get(key);
    if (!entry || entry.resetAt <= now) {
      if (this.entries.size >= MAX_KEYS) this.prune(now);
      entry = { count: 0, resetAt: now + this.windowMs };
      this.entries.set(key, entry);
    }
    if (entry.count >= this.limit) return Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    entry.count++;
    return 0;
  }
  /** Returns an attempt that turned out to be legitimate. */
  refund(key: string): void {
    const entry = this.entries.get(key);
    if (entry && entry.count > 0) entry.count--;
  }
  clear(key: string): void { this.entries.delete(key); }

  private prune(now: number): void {
    for (const [key, entry] of this.entries) if (entry.resetAt <= now) this.entries.delete(key);
    for (const key of this.entries.keys()) {
      if (this.entries.size < MAX_KEYS) break;
      this.entries.delete(key);
    }
  }
}

const QUARTER_HOUR = 15 * 60_000;
export const accountAttempts = new RateLimiter(5, QUARTER_HOUR);
// A whole school can share one address, so this limit is deliberately wider.
export const addressAttempts = new RateLimiter(50, QUARTER_HOUR);
export const registrations = new RateLimiter(20, 60 * 60_000);
