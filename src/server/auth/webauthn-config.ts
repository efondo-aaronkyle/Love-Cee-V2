import "server-only";
import { getServerEnv } from "@/lib/env";

export interface WebAuthnRpConfig {
  rpName: string;
  rpID: string;
  expectedOrigin: string;
}

/**
 * Derives WebAuthn RP ID and expected origin safely from the incoming request
 * and configured APP_URL so Passkeys work seamlessly on both localhost and
 * production HTTPS deployments (Vercel / custom domains).
 */
export function resolveWebAuthnRpConfig(request: Request): WebAuthnRpConfig {
  const env = getServerEnv();
  const appUrl = new URL(env.APP_URL);

  const forwardedHost = request.headers.get("x-forwarded-host")?.trim();
  const hostHeader = (forwardedHost || request.headers.get("host"))?.trim();
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const originHeader = request.headers.get("origin")?.trim();

  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      const isTrustedHost =
        originUrl.host === appUrl.host ||
        (hostHeader !== undefined && originUrl.host === hostHeader) ||
        (env.NODE_ENV !== "production" &&
          (originUrl.hostname === "localhost" ||
            originUrl.hostname === "127.0.0.1"));

      if (isTrustedHost) {
        return {
          rpName: env.SHOP_NAME,
          rpID: originUrl.hostname,
          expectedOrigin: originUrl.origin,
        };
      }
    } catch {
      // Fall back to host/APP_URL below.
    }
  }

  if (hostHeader) {
    const isLocalHost =
      hostHeader.startsWith("localhost") || hostHeader.startsWith("127.0.0.1");
    const proto =
      forwardedProto || (isLocalHost ? "http" : appUrl.protocol.replace(":", ""));
    const parsed = new URL(`${proto}://${hostHeader}`);
    return {
      rpName: env.SHOP_NAME,
      rpID: parsed.hostname,
      expectedOrigin: parsed.origin,
    };
  }

  return {
    rpName: env.SHOP_NAME,
    rpID: appUrl.hostname,
    expectedOrigin: appUrl.origin,
  };
}
