/**
 * Sliding-window in-memory rate limiter for V1 (free-tier, zero extra services).
 * Interface is small so an Upstash Redis / Postgres backend can replace it later.
 */

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
}

export const RATE_LIMIT_PRESETS = {
  general: { maxRequests: 60, windowMs: 60_000 },
  auth: { maxRequests: 15, windowMs: 60_000 },
  channels: { maxRequests: 10, windowMs: 60_000 },
  reports: { maxRequests: 20, windowMs: 86_400_000 },
} satisfies Record<string, RateLimitConfig>;

const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  config: RateLimitConfig,
  nowMs: number = Date.now(),
): RateLimitResult {
  const windowStart = nowMs - config.windowMs;
  const existing = buckets.get(key) ?? [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= config.maxRequests) {
    const oldest = active[0] ?? nowMs;
    buckets.set(key, active);
    return {
      allowed: false,
      remaining: 0,
      resetAtMs: oldest + config.windowMs,
    };
  }

  active.push(nowMs);
  buckets.set(key, active);

  // Light cleanup to prevent unbounded growth in long-running dev servers
  if (buckets.size > 5_000) {
    for (const [k, timestamps] of buckets) {
      if (timestamps.every((ts) => ts <= windowStart)) {
        buckets.delete(k);
      }
    }
  }

  const oldest = active[0] ?? nowMs;
  return {
    allowed: true,
    remaining: Math.max(0, config.maxRequests - active.length),
    resetAtMs: oldest + config.windowMs,
  };
}

export function resetRateLimitsForTests() {
  buckets.clear();
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "local";
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}
