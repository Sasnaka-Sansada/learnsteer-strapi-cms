// The dashboard session token is issued and signed by Strapi (POST /api/cms/auth/login)
// and verified by Strapi on every request. Here we only read its expiry, for the
// optimistic redirect in proxy.ts. No Node-only imports: proxy.ts uses this too.

export const AUTH_COOKIE_NAME = "learnsteer_auth_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days, same as Strapi

export interface SessionPayload {
  uid: number;
  exp: number; // unix seconds
}

function b64urlDecode(str: string): string {
  return atob(str.replace(/-/g, "+").replace(/_/g, "/"));
}

/** Decodes (does NOT verify) the token and checks it has not expired. */
export function readSession(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  try {
    const payload = JSON.parse(b64urlDecode(body)) as SessionPayload;
    if (typeof payload.uid !== "number" || typeof payload.exp !== "number") return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
