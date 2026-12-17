// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { loginSchema } from "@/features/auth/schemas";
import { signSessionToken, verifySessionToken } from "@/server/auth/jwt";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  recordFailedLoginAttempt,
  resetAllLoginRateLimits,
} from "@/server/auth/rate-limit";

const TEST_SECRET = "test-secret-key-with-at-least-32-characters-long";

describe("loginSchema validation", () => {
  it("accepts valid username or email credentials", () => {
    const parsed = loginSchema.safeParse({
      identifier: "  superadmin  ",
      password: "SuperAdmin123!",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.identifier).toBe("superadmin");
    }
  });

  it("rejects empty identifier or password", () => {
    const parsed = loginSchema.safeParse({ identifier: "   ", password: "" });
    expect(parsed.success).toBe(false);
  });
});

describe("session JWT helpers (jose)", () => {
  it("signs and verifies a valid session token", async () => {
    const token = await signSessionToken(
      { sub: "1", jti: "session-uuid-1", role: "superadmin" },
      TEST_SECRET,
      300,
    );

    const verified = await verifySessionToken(token, TEST_SECRET);
    expect(verified).toEqual({
      sub: "1",
      jti: "session-uuid-1",
      role: "superadmin",
    });
  });

  it("returns null for invalid secret or tampered token", async () => {
    const token = await signSessionToken(
      { sub: "1", jti: "session-uuid-2", role: "admin" },
      TEST_SECRET,
      300,
    );

    const wrongSecret = await verifySessionToken(
      token,
      "different-secret-key-with-at-least-32-chars",
    );
    expect(wrongSecret).toBeNull();
    expect(await verifySessionToken("not-a-jwt", TEST_SECRET)).toBeNull();
  });
});

describe("login sliding-window rate limiter", () => {
  beforeEach(() => {
    resetAllLoginRateLimits();
  });

  it("blocks after reaching max failed attempts and resets on clear", () => {
    const key = "127.0.0.1:superadmin";
    const now = 1_000_000;

    for (let i = 0; i < 3; i += 1) {
      recordFailedLoginAttempt(key, now, 60_000);
    }

    const blocked = checkLoginRateLimit(key, now + 1_000, 3);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    clearLoginRateLimit(key);
    expect(checkLoginRateLimit(key, now + 1_000, 3).allowed).toBe(true);
  });
});
