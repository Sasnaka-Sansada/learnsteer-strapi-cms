import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, readSession } from "@/lib/session-token";

// Optimistic check only: the token is issued and verified by Strapi. This just
// checks that a non-expired token is present; server actions ask Strapi.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAuthenticated = !!readSession(request.cookies.get(AUTH_COOKIE_NAME)?.value);

  if (pathname.startsWith("/dashboard") && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    const res = NextResponse.redirect(loginUrl);
    // Drop stale/expired cookies.
    if (request.cookies.has(AUTH_COOKIE_NAME)) res.cookies.delete(AUTH_COOKIE_NAME);
    return res;
  }

  if ((pathname === "/login" || pathname === "/") && isAuthenticated) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login", "/"],
};
