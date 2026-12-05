import "server-only";
import { cookies } from "next/headers";
import { AUTH_COOKIE_NAME } from "@/lib/session-token";

/**
 * Server-side client for the Strapi CMS backend (/api/cms/* in the Strapi app).
 * The dashboard keeps no database of its own: every read and write goes
 * through Strapi, with the signed-in user's session token, so Strapi enforces
 * roles, the review workflow, PDF rules and the student-platform sync.
 */

export type DbProjectionTarget = "prod" | "staging";
export const DB_TARGET_COOKIE_NAME = "ls_db_target";

export function isAzureCloud(): boolean {
  const override = process.env.APP_RUNTIME?.trim().toLowerCase();
  if (override === "azure") return true;
  if (override === "local") return false;
  return Boolean(process.env.CONTAINER_APP_NAME || process.env.WEBSITE_SITE_NAME);
}

const cleanUrl = (u?: string) => (u || "").trim().replace(/\/$/, "");

export function getProdStrapiUrl(): string {
  return cleanUrl(process.env.STRAPI_PROD_URL || process.env.STRAPI_URL || "http://localhost:1337");
}

export function getStagingStrapiUrl(): string {
  // In Azure Cloud, app-strapi-cms-staging has been retired to save cost;
  // NeonDB switching is handled directly via CMS_DB_TARGET on app-strapi-cms.
  if (isAzureCloud()) return "";
  return cleanUrl(process.env.STRAPI_STAGING_URL || process.env.STRAPI_URL || "http://localhost:1337");
}

/**
 * Resolves the active DB projection target:
 * - Local runtime: ALWAYS 'staging'.
 * - Azure Cloud: defaults to 'prod', switchable to 'staging' by Super Admin via httpOnly cookie.
 */
export async function getActiveDbTarget(): Promise<DbProjectionTarget> {
  if (!isAzureCloud()) return "staging";
  const cookieVal = (await cookies()).get(DB_TARGET_COOKIE_NAME)?.value;
  if (cookieVal === "staging" && getStagingStrapiUrl()) return "staging";
  return "prod";
}

export async function getActiveStrapiUrl(overrideTarget?: DbProjectionTarget): Promise<string> {
  const target = overrideTarget ?? (await getActiveDbTarget());
  if (target === "staging") {
    const staging = getStagingStrapiUrl();
    if (staging) return staging;
  }
  return getProdStrapiUrl();
}

export const STRAPI_URL = getProdStrapiUrl();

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
  init: { method?: string; body?: unknown; auth?: boolean; form?: FormData; target?: DbProjectionTarget } = {}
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
  const baseUrl = await getActiveStrapiUrl(init.target);
  try {
    const res = await fetch(`${baseUrl}/api/cms${path}`, {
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
