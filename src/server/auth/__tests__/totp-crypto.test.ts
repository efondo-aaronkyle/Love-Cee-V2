import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "../crypto";
import {
  base32Decode,
  base32Encode,
  buildTotpUri,
  formatTotpSecretForManualEntry,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpCodeForStep,
  generateTotpSecret,
  normalizeRecoveryCode,
  verifyTotpCode,
} from "../totp";

describe("TOTP & MFA crypto helpers", () => {
  it("matches RFC 6238 SHA-1 test vector", () => {
    // RFC 6238 ASCII secret "12345678901234567890" -> Base32 "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
    const rfcSecret = base32Encode(Buffer.from("12345678901234567890", "utf8"));
    expect(rfcSecret).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode(rfcSecret).toString("utf8")).toBe(
      "12345678901234567890",
    );

    // At T = 59s (step 1), RFC 6238 8-digit SHA-1 value is 94287082 -> 6-digit is 287082
    expect(generateTotpCode(rfcSecret, 59_000)).toBe("287082");
  });

  it("verifies valid codes within drift window and blocks replayed steps", () => {
    const secret = generateTotpSecret();
    const fixedTime = 1_750_000_000_000;
    const code = generateTotpCode(secret, fixedTime);

    const firstCheck = verifyTotpCode({
      secret,
      code,
      timestampMs: fixedTime,
    });
    expect(firstCheck.valid).toBe(true);
    expect(firstCheck.matchedStep).not.toBeNull();

    // Replaying the exact same step should fail
    const replayCheck = verifyTotpCode({
      secret,
      code,
      lastUsedStep: firstCheck.matchedStep,
      timestampMs: fixedTime,
    });
    expect(replayCheck.valid).toBe(false);

    // Next step still succeeds
    const nextStep = (firstCheck.matchedStep ?? 0) + 1;
    const nextCode = generateTotpCodeForStep(secret, nextStep);
    const nextCheck = verifyTotpCode({
      secret,
      code: nextCode,
      lastUsedStep: firstCheck.matchedStep,
      timestampMs: fixedTime + 30_000,
    });
    expect(nextCheck.valid).toBe(true);
  });

  it("builds valid otpauth URI and formatted manual key", () => {
    const secret = "JBSWY3DPEHPK3PXP";
    expect(formatTotpSecretForManualEntry(secret)).toBe("JBSW Y3DP EHPK 3PXP");

    const uri = buildTotpUri({
      issuer: "Love Cee",
      accountName: "owner@lovecee.com",
      secret,
    });
    expect(uri).toContain("otpauth://totp/Love%20Cee:owner%40lovecee.com");
    expect(uri).toContain("secret=JBSWY3DPEHPK3PXP");
    expect(uri).toContain("issuer=Love+Cee");
  });

  it("generates formatted unambiguous recovery codes", () => {
    const codes = generateRecoveryCodes(8);
    expect(codes).toHaveLength(8);
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      expect(code).not.toMatch(/[0O1IL]/);
    }
    expect(normalizeRecoveryCode("abcd efgh")).toBe("ABCD-EFGH");
  });

  it("encrypts and decrypts secrets with AES-256-GCM and rejects tampering", () => {
    const master = "a-super-strong-master-secret-key-at-least-32-chars";
    const secret = generateTotpSecret();
    const encrypted = encryptSecret(secret, master);

    expect(encrypted).not.toContain(secret);
    expect(decryptSecret(encrypted, master)).toBe(secret);

    const tampered = `${encrypted.slice(0, -2)}AA`;
    expect(() => decryptSecret(tampered, master)).toThrow();
  });
});
