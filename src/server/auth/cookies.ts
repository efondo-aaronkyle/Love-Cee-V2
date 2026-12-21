import "server-only";
import type { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { MFA_CHALLENGE_TTL_SECONDS, SESSION_TTL_SECONDS } from "./jwt";

export const SESSION_COOKIE_NAME = "lovecee_session";
export const MFA_CHALLENGE_COOKIE_NAME = "lovecee_mfa_challenge";
export const PASSKEY_CHALLENGE_COOKIE_NAME = "lovecee_passkey_challenge";

function shouldUseSecureCookie(): boolean {
  const { APP_URL } = getServerEnv();
  return APP_URL.startsWith("https://");
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export function setMfaChallengeCookie(
  response: NextResponse,
  token: string,
): void {
  response.cookies.set(MFA_CHALLENGE_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: MFA_CHALLENGE_TTL_SECONDS,
  });
}

export function clearMfaChallengeCookie(response: NextResponse): void {
  response.cookies.set(MFA_CHALLENGE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export function setPasskeyChallengeCookie(
  response: NextResponse,
  challengeId: string,
): void {
  response.cookies.set(PASSKEY_CHALLENGE_COOKIE_NAME, challengeId, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: MFA_CHALLENGE_TTL_SECONDS,
  });
}

export function clearPasskeyChallengeCookie(response: NextResponse): void {
  response.cookies.set(PASSKEY_CHALLENGE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}
