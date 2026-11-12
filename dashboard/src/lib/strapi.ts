import "server-only";
import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/session-token";

/**
 * Server-side client for the Strapi CMS backend (/api/cms/* in the Strapi app).
 * The dashboard keeps no database of its own: every read and write goes
 * through Strapi, with the signed-in user's session token, so Strapi enforces
 * roles, the review workflow, PDF rules and the student-platform sync.
 */

export const STRAPI_URL = (process.env.STRAPI_URL || "http://localhost:1337").replace(/\/$/, "");

export class CmsApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export type CmsResult<T> = { success: boolean; data?: T; error?: string; [k: string]: unknown };

async function token(): Promise<string | undefined> {
  return (await cookies()).get(AUTH_COOKIE_NAME)?.value;
}

/** Raw call. Never throws on HTTP errors; returns Strapi's { success, data, error } body. */
export async function cmsFetch<T = unknown>(
  path: string,
  init: { method?: string; body?: unknown; auth?: boolean; form?: FormData } = {}
): Promise<CmsResult<T> & { status: number }> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (init.auth !== false) {
    const t = await token();
    if (!t) return { success: false, error: "You must be signed in.", status: 401 };
    headers.Authorization = `Bearer ${t}`;
  }
  let body: BodyInit | undefined;
  if (init.form) body = init.form;
  else if (init.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  try {
    const res = await fetch(`${STRAPI_URL}/api/cms${path}`, {
      method: init.method || "GET",
      headers,
      body,
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as CmsResult<T> | null;
    if (!json) return { success: false, error: `CMS server error (${res.status})`, status: res.status };
    if (!res.ok && json.success === undefined) {
      // Strapi's own error format: { error: { message } }
      const msg = (json as any)?.error?.message || `CMS server error (${res.status})`;
      return { success: false, error: msg, status: res.status };
    }
    return { ...json, status: res.status };
  } catch (err) {
    console.error("[cms] request failed:", path, err);
    return { success: false, error: "Cannot reach the CMS server. Is Strapi running?", status: 503 };
  }
}

/** Throws CmsApiError unless the call succeeded; returns `data`. */
export async function cms<T = unknown>(path: string, init?: Parameters<typeof cmsFetch>[1]): Promise<T> {
  const r = await cmsFetch<T>(path, init);
  if (!r.success) throw new CmsApiError(r.error || "Request failed", r.status);
  return r.data as T;
}
