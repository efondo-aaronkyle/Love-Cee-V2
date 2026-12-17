import "server-only";
import { getServerEnv } from "@/lib/env";
import { ForbiddenError } from "@/server/errors/app-error";

/**
 * Verifies same-origin requests on state-changing API endpoints (POST/PUT/PATCH/DELETE).
 * Complements SameSite=Lax cookies as defense-in-depth against CSRF.
 */
export function assertSameOrigin(request: Request): void {
  const originHeader = request.headers.get("origin");
  if (!originHeader) {
    // Non-browser / curl / same-origin server requests may omit Origin.
    return;
  }

  let originHost: string;
  try {
    originHost = new URL(originHeader).host;
  } catch {
    throw new ForbiddenError("Invalid request origin");
  }

  const requestHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const allowedHosts = new Set<string>();

  if (requestHost) {
    allowedHosts.add(requestHost);
  }

  try {
    allowedHosts.add(new URL(getServerEnv().APP_URL).host);
  } catch {
    // Ignored if APP_URL parsing fails.
  }

  if (!allowedHosts.has(originHost)) {
    throw new ForbiddenError("Cross-origin state-changing request rejected");
  }
}

export function getClientIp(request: Request): string | null {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() ?? null;
  }
  return request.headers.get("x-real-ip")?.trim() ?? null;
}
