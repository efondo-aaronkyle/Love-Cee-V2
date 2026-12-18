const SENSITIVE_KEY_PATTERN =
  /^(password|passwordhash|password_hash|passwd|secret|token|accesstoken|refreshtoken|jwt|cookie|cookies|session|sessionid|sessiontoken|authorization|apikey|api_key|privatekey|private_key|credential|credentials|email|ipaddress|ip_address|creditcard|cvv|pin)$/i;

const MAX_DEPTH = 4;
const MAX_KEYS = 30;
const MAX_ARRAY_ITEMS = 25;
const MAX_STRING_LENGTH = 200;

function sanitizeValue(value: unknown, depth: number): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "boolean" || typeof value === "number") {
    return Number.isFinite(value) || typeof value === "boolean" ? value : null;
  }
  if (typeof value === "string") {
    return value.length > MAX_STRING_LENGTH
      ? `${value.slice(0, MAX_STRING_LENGTH)}…`
      : value;
  }
  if (depth >= MAX_DEPTH) {
    return "[truncated]";
  }
  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_ITEMS)
      .map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>).slice(
      0,
      MAX_KEYS,
    );
    for (const [key, entryVal] of entries) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        continue;
      }
      out[key] = sanitizeValue(entryVal, depth + 1);
    }
    return out;
  }
  return String(value).slice(0, MAX_STRING_LENGTH);
}

/**
 * Strips secrets, credentials, session tokens, and PII fields from audit metadata
 * so sensitive data is never persisted or exposed to clients.
 */
export function sanitizeAuditMetadata(
  metadata: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!metadata) return null;
  const sanitized = sanitizeValue(metadata, 0);
  if (!sanitized || typeof sanitized !== "object" || Array.isArray(sanitized)) {
    return null;
  }
  const obj = sanitized as Record<string, unknown>;
  return Object.keys(obj).length > 0 ? obj : null;
}
