import "server-only";
import { cookies } from "next/headers";
import type { AdminPermission, UserRole } from "@/types";
import { AUTH_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@/lib/session-token";
import { cmsFetch } from "@/lib/strapi";
import type { PermissionCheck } from "@/lib/permissions";

// Server-only helpers. Deliberately NOT a "use server" module, so none of
// these become remotely callable server actions.

export interface AuthSession {
  userId: number;
  email: string;
  name: string;
  role: UserRole;
  avatar?: string | null;
  permissions: AdminPermission[];
  department: string;
  simulationCompleted?: boolean;
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE_NAME);
}

/**
 * Asks Strapi who the token belongs to. Strapi loads the user fresh each time,
 * so role changes and deactivations take effect immediately.
 */
export async function getSession(): Promise<AuthSession | null> {
  const r = await cmsFetch<AuthSession>("/auth/me");
  return r.success && r.data ? r.data : null;
}

export class AuthError extends Error {}

/**
 * Throws AuthError unless there is a valid session that passes `check`.
 * Strapi enforces the same rules again on its side; this only gives an early,
 * clear error.
 */
export async function requireSession(check?: PermissionCheck): Promise<AuthSession> {
  const session = await getSession();
  if (!session) throw new AuthError("You must be signed in.");
  if (check && !check(session)) {
    throw new AuthError("You do not have permission to perform this action.");
  }
  return session;
}
