interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const DEFAULT_MAX_ATTEMPTS = 10;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const loginBuckets = new Map<string, RateLimitBucket>();

export interface RateLimitStatus {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkLoginRateLimit(
  key: string,
  now = Date.now(),
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
): RateLimitStatus {
  const existing = loginBuckets.get(key);

  if (!existing || existing.resetAt <= now) {
    if (existing) {
      loginBuckets.delete(key);
    }
    return {
      allowed: true,
      remaining: maxAttempts,
      retryAfterSeconds: 0,
    };
  }

  if (existing.count >= maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - existing.count),
    retryAfterSeconds: 0,
  };
}

export function recordFailedLoginAttempt(
  key: string,
  now = Date.now(),
  windowMs = DEFAULT_WINDOW_MS,
): void {
  const existing = loginBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    loginBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  existing.count += 1;
}

export function clearLoginRateLimit(key: string): void {
  loginBuckets.delete(key);
}

export function resetAllLoginRateLimits(): void {
  loginBuckets.clear();
}
