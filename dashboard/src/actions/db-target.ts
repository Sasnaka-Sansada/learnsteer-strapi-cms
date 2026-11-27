"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getSession, clearSessionCookie } from "@/lib/auth";
import {
  cmsFetch,
  DB_TARGET_COOKIE_NAME,
  getActiveDbTarget,
  getProdStrapiUrl,
  getStagingStrapiUrl,
  isAzureCloud,
  type DbProjectionTarget,
} from "@/lib/strapi";

export interface DbProjectionState {
  allowed: boolean;
  runtime: "azure" | "local";
  target: DbProjectionTarget;
  canSwitch: boolean;
  prodConfigured: boolean;
  stagingConfigured: boolean;
}

/**
 * Strictly Super Administrator only: returns current DB projection target and
 * whether switching between Production (Azure) and Staging (Neon) is available.
 */
export async function getDbProjectionStateAction(): Promise<DbProjectionState> {
  const session = await getSession();
  if (!session || session.role !== "Super Administrator") {
    return {
      allowed: false,
      runtime: isAzureCloud() ? "azure" : "local",
      target: isAzureCloud() ? "prod" : "staging",
      canSwitch: false,
      prodConfigured: false,
      stagingConfigured: false,
    };
  }

  const azure = isAzureCloud();
  const prodConfigured = Boolean(getProdStrapiUrl());
  const stagingConfigured = Boolean(getStagingStrapiUrl());
  const target = await getActiveDbTarget();

  return {
    allowed: true,
    runtime: azure ? "azure" : "local",
    target,
    canSwitch: azure && prodConfigured && stagingConfigured,
    prodConfigured,
    stagingConfigured,
  };
}

/**
 * Strictly Super Administrator only: switches the dashboard's projected Strapi CMS
 * database between Production (Azure DB) and Staging (Neon DB).
 * Requires explicit typed confirmation ("PRODUCTION" or "STAGING").
 */
export async function setDbProjectionTargetAction(
  nextTarget: DbProjectionTarget,
  confirmation: string
): Promise<{
  success: boolean;
  target?: DbProjectionTarget;
  requiresRelogin?: boolean;
  error?: string;
}> {
  const session = await getSession();
  if (!session || session.role !== "Super Administrator") {
    return { success: false, error: "Only Super Administrators can switch database projections." };
  }

  if (!isAzureCloud()) {
    return { success: false, error: "Local runtime is locked to the Staging (Neon) database only." };
  }

  if (nextTarget !== "prod" && nextTarget !== "staging") {
    return { success: false, error: "Invalid database target." };
  }

  const expected = nextTarget === "prod" ? "PRODUCTION" : "STAGING";
  if (confirmation.trim().toUpperCase() !== expected) {
    return { success: false, error: `Please type ${expected} to confirm.` };
  }

  if (nextTarget === "staging" && !getStagingStrapiUrl()) {
    return { success: false, error: "Staging Strapi backend URL (STRAPI_STAGING_URL) is not configured." };
  }
  if (nextTarget === "prod" && !getProdStrapiUrl()) {
    return { success: false, error: "Production Strapi backend URL (STRAPI_PROD_URL) is not configured." };
  }

  const cookieStore = await cookies();
  cookieStore.set(DB_TARGET_COOKIE_NAME, nextTarget, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  // Verify whether the current session token is also valid on the target DB
  const check = await cmsFetch("/auth/me", { target: nextTarget });
  let requiresRelogin = false;
  if (!check.success) {
    await clearSessionCookie();
    requiresRelogin = true;
  }

  try {
    revalidatePath("/dashboard", "layout");
  } catch {
    // ignore outside request context
  }

  return { success: true, target: nextTarget, requiresRelogin };
}
