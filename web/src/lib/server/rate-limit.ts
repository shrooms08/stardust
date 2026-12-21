/**
 * Counts requests per visitor in fixed time windows. Kept in memory, so each server instance counts
 * separately and a restart resets it. It slows down abuse; the hard limits are elsewhere.
 */
export class RateLimiter {
  private windowStart = -Infinity;
  private counts = new Map<string, number>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  allow(visitor: string): boolean {
    if (this.now() - this.windowStart >= this.windowMs) {
      this.windowStart = this.now();
      this.counts = new Map();
    }
    const count = (this.counts.get(visitor) ?? 0) + 1;
    this.counts.set(visitor, count);
    return count <= this.limit;
  }
}
