import crypto from "node:crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const RECOVERY_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // Excludes 0, O, 1, I, L

export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
export const TOTP_DRIFT_STEPS = 1; // Accept previous, current, and next 30s window

export function base32Encode(buffer: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(encoded: string): Buffer {
  const cleaned = encoded
    .trim()
    .toUpperCase()
    .replace(/[\s=-]+/g, "");

  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) {
      throw new Error("Invalid Base32 character in TOTP secret");
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generates a 160-bit (20-byte) Base32-encoded TOTP secret compatible with
 * Google Authenticator and Microsoft Authenticator.
 */
export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function formatTotpSecretForManualEntry(secret: string): string {
  return secret
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/(.{4})/g, "$1 ")
    .trim();
}

export function buildTotpUri(params: {
  issuer: string;
  accountName: string;
  secret: string;
}): string {
  const issuer = params.issuer.trim();
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(params.accountName.trim())}`;
  const query = new URLSearchParams({
    secret: params.secret,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}

export function getTotpStep(timestampMs = Date.now()): number {
  return Math.floor(timestampMs / 1000 / TOTP_PERIOD_SECONDS);
}

export function generateTotpCodeForStep(secret: string, step: number): string {
  const key = base32Decode(secret);
  const counterBuffer = Buffer.alloc(8);
  const high = Math.floor(step / 0x100000000);
  const low = step >>> 0;
  counterBuffer.writeUInt32BE(high, 0);
  counterBuffer.writeUInt32BE(low, 4);

  const hmac = crypto.createHmac("sha1", key).update(counterBuffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % 10 ** TOTP_DIGITS;
  return String(otp).padStart(TOTP_DIGITS, "0");
}

export function generateTotpCode(
  secret: string,
  timestampMs = Date.now(),
): string {
  return generateTotpCodeForStep(secret, getTotpStep(timestampMs));
}

export interface VerifyTotpResult {
  valid: boolean;
  matchedStep: number | null;
}

/**
 * Verifies a 6-digit TOTP code with ±1 window tolerance and optional replay
 * protection (rejecting any step <= lastUsedStep).
 */
export function verifyTotpCode(params: {
  secret: string;
  code: string;
  lastUsedStep?: number | null;
  timestampMs?: number;
}): VerifyTotpResult {
  const normalizedCode = params.code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalizedCode)) {
    return { valid: false, matchedStep: null };
  }

  const currentStep = getTotpStep(params.timestampMs ?? Date.now());
  const codeBuffer = Buffer.from(normalizedCode, "utf8");

  for (let delta = -TOTP_DRIFT_STEPS; delta <= TOTP_DRIFT_STEPS; delta++) {
    const candidateStep = currentStep + delta;
    if (candidateStep < 0) continue;
    if (
      params.lastUsedStep !== null &&
      params.lastUsedStep !== undefined &&
      candidateStep <= params.lastUsedStep
    ) {
      continue;
    }

    const expected = generateTotpCodeForStep(params.secret, candidateStep);
    const expectedBuffer = Buffer.from(expected, "utf8");
    if (crypto.timingSafeEqual(codeBuffer, expectedBuffer)) {
      return { valid: true, matchedStep: candidateStep };
    }
  }

  return { valid: false, matchedStep: null };
}

/**
 * Generates human-friendly 8-character backup recovery codes (XXXX-XXXX).
 */
export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = crypto.randomBytes(8);
    let raw = "";
    for (let j = 0; j < 8; j++) {
      raw += RECOVERY_ALPHABET[bytes[j] % RECOVERY_ALPHABET.length];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

export function normalizeRecoveryCode(input: string): string {
  const cleaned = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length !== 8) {
    return cleaned;
  }
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}`;
}
