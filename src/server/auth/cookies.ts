import "server-only";
import type { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { SESSION_TTL_SECONDS } from "./jwt";

export const SESSION_COOKIE_NAME = "lovecee_session";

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
