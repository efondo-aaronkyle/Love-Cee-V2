import { describe, expect, it } from "vitest";
import { recordViewEventSchema } from "@/features/audit-logs/schemas";
import { sanitizeAuditMetadata } from "@/lib/audit-sanitize";

describe("sanitizeAuditMetadata & recordViewEventSchema", () => {
  it("strips sensitive credentials, tokens, cookies, emails, and IPs while keeping safe fields", () => {
    const cleaned = sanitizeAuditMetadata({
      sku: "LC-CK-001",
      username: "superadmin",
      passwordChanged: true,
      password: "SuperSecretPassword!",
      passwordHash: "$2b$12$hashed",
      token: "eyJhbGciOiJIUzI1NiJ9...",
      cookie: "lovecee_session=abc",
      email: "owner@lovecee.local",
      ipAddress: "172.21.0.1",
      nested: {
        roleName: "admin",
        sessionId: "sess-123",
        apiKey: "sk_live_secret",
      },
    });

    expect(cleaned).toEqual({
      sku: "LC-CK-001",
      username: "superadmin",
      passwordChanged: true,
      nested: {
        roleName: "admin",
      },
    });
  });

  it("validates strict allowlisted page and entity view payloads", () => {
    expect(
      recordViewEventSchema.safeParse({ kind: "page", page: "inventory" })
        .success,
    ).toBe(true);
    expect(
      recordViewEventSchema.safeParse({
        kind: "entity",
        entityType: "product",
        entityId: 4,
      }).success,
    ).toBe(true);
    expect(
      recordViewEventSchema.safeParse({ kind: "page", page: "admin/secret" })
        .success,
    ).toBe(false);
    expect(
      recordViewEventSchema.safeParse({
        kind: "entity",
        entityType: "product",
        entityId: -1,
      }).success,
    ).toBe(false);
  });
});
