import { NextResponse, type NextRequest } from "next/server";
import { verifySessionToken } from "@/server/auth/jwt";

const SESSION_COOKIE_NAME = "lovecee_session";

const PROTECTED_PREFIXES = [
  "/pos",
  "/inventory",
  "/schedules",
  "/expenses",
  "/dashboard",
  "/reports",
  "/users",
  "/roles",
  "/audit-logs",
  "/account",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Optimistic request guard (Next.js 16 Proxy).
 * Verifies the JWT signature before entering protected dashboard routes.
 * Full DB session revocation & live RBAC checks are enforced in Server Components and API handlers.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const secret = process.env.JWT_SECRET;

  const isAuthenticated =
    Boolean(token && secret) &&
    (await verifySessionToken(token!, secret!)) !== null;

  if (isProtectedPath(pathname) && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/pos/:path*",
    "/inventory/:path*",
    "/schedules/:path*",
    "/expenses/:path*",
    "/dashboard/:path*",
    "/reports/:path*",
    "/users/:path*",
    "/roles/:path*",
    "/audit-logs/:path*",
    "/account/:path*",
  ],
};
