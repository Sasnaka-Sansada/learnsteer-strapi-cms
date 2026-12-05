"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { cmsFetch, isAzureCloud } from "@/lib/strapi";

interface StoredMaintenanceState {
  enabled: boolean;
  blockAccess?: boolean;
  message: string;
  source: "manual" | "deployment";
  updatedAt: string;
  updatedBy: string;
  lastStrapiRevision: string | null;
  dismissedDashboardRevisions?: string[];
}

export interface MaintenanceBannerData {
  enabled: boolean;
  blockAccess: boolean;
  message: string;
  source: "manual" | "deployment" | "offline";
  updatedAt: string | null;
  updatedBy: string | null;
  deployedRevision: string | null;
  dashboardRevision: string | null;
  strapiRevision: string | null;
  autoOnAzureDeploy: boolean;
  runtime: "azure" | "local";
}

const DEFAULT_DEPLOY_MESSAGE =
  "We're rolling out a quick update to LearnSteer CMS with the latest improvements. Things will be back to normal in a moment — thank you for your patience!";

// Short in-memory cache: the layout reads this on every navigation.
const MAINTENANCE_TTL_MS = 10_000;
let maintenanceCache: { at: number; res: Awaited<ReturnType<typeof cmsFetch<StoredMaintenanceState>>> } | null = null;

async function fetchStoredMaintenance() {
  if (maintenanceCache && Date.now() - maintenanceCache.at < MAINTENANCE_TTL_MS) return maintenanceCache.res;
  const res = await cmsFetch<StoredMaintenanceState>("/system/maintenance", { auth: false });
  if (res.success) maintenanceCache = { at: Date.now(), res };
  return res;
}

/**
 * Returns the active maintenance banner state. Automatically flags maintenance ON
 * when a new Azure Container Apps revision is deployed for either Strapi or the Dashboard,
 * until a Super Administrator turns it off.
 */
export async function getMaintenanceBannerAction(): Promise<MaintenanceBannerData> {
  const azure = isAzureCloud();
  const runtime: "azure" | "local" = azure ? "azure" : "local";
  const autoOnAzureDeploy = process.env.AUTO_MAINTENANCE_ON_DEPLOY !== "false";
  const dashboardRevision = azure
    ? process.env.CONTAINER_APP_REVISION?.trim() || process.env.WEBSITE_INSTANCE_ID?.trim() || null
    : null;

  const res = await fetchStoredMaintenance();
  if (!res.success || !res.data) {
    if (azure && res.status === 503) {
      return {
        enabled: true,
        blockAccess: false,
        message: "CMS backend is currently updating. Please wait a moment and refresh.",
        source: "offline",
        updatedAt: null,
        updatedBy: "Azure Deployment",
        deployedRevision: dashboardRevision,
        dashboardRevision,
        strapiRevision: null,
        autoOnAzureDeploy,
        runtime,
      };
    }

    return {
      enabled: false,
      blockAccess: false,
      message: "",
      source: "manual",
      updatedAt: null,
      updatedBy: null,
      deployedRevision: dashboardRevision,
      dashboardRevision,
      strapiRevision: null,
      autoOnAzureDeploy,
      runtime,
    };
  }

  const stored = res.data;
  const dismissed = Array.isArray(stored.dismissedDashboardRevisions)
    ? stored.dismissedDashboardRevisions
    : [];

  if (stored.enabled) {
    return {
      enabled: true,
      blockAccess: Boolean(stored.blockAccess),
      message: stored.message || DEFAULT_DEPLOY_MESSAGE,
      source: stored.source === "deployment" ? "deployment" : "manual",
      updatedAt: stored.updatedAt || null,
      updatedBy: stored.updatedBy || null,
      deployedRevision: stored.lastStrapiRevision || dashboardRevision,
      dashboardRevision,
      strapiRevision: stored.lastStrapiRevision || null,
      autoOnAzureDeploy,
      runtime,
    };
  }

  if (
    azure &&
    autoOnAzureDeploy &&
    dashboardRevision &&
    !dismissed.includes(dashboardRevision)
  ) {
    return {
      enabled: true,
      blockAccess: false,
      message: DEFAULT_DEPLOY_MESSAGE,
      source: "deployment",
      updatedAt: null,
      updatedBy: "Azure Deployment",
      deployedRevision: dashboardRevision,
      dashboardRevision,
      strapiRevision: stored.lastStrapiRevision || null,
      autoOnAzureDeploy,
      runtime,
    };
  }

  return {
    enabled: false,
    blockAccess: false,
    message: stored.message || "",
    source: stored.source === "deployment" ? "deployment" : "manual",
    updatedAt: stored.updatedAt || null,
    updatedBy: stored.updatedBy || null,
    deployedRevision: stored.lastStrapiRevision || dashboardRevision,
    dashboardRevision,
    strapiRevision: stored.lastStrapiRevision || null,
    autoOnAzureDeploy,
    runtime,
  };
}

/**
 * Super Administrator or Developer: toggles the maintenance banner ON/OFF,
 * sets whether non-Super-Admin/non-Developer dashboard access & login should be blocked,
 * and optionally sets a custom banner message.
 */
export async function setMaintenanceBannerAction(
  enabled: boolean,
  message?: string,
  blockAccess?: boolean
): Promise<{ success: boolean; data?: MaintenanceBannerData; error?: string }> {
  const session = await getSession();
  const isSuperOrDev = session?.role === "Super Administrator" || session?.role === "Developer";
  if (!session || !isSuperOrDev) {
    return {
      success: false,
      error: "Only Super Administrators or Developers can toggle the maintenance banner.",
    };
  }

  const azure = isAzureCloud();
  const dashboardRevision = azure
    ? process.env.CONTAINER_APP_REVISION?.trim() || process.env.WEBSITE_INSTANCE_ID?.trim() || null
    : null;

  const res = await cmsFetch<StoredMaintenanceState>("/system/maintenance", {
    method: "PUT",
    body: {
      enabled,
      blockAccess: enabled ? Boolean(blockAccess) : false,
      message,
      dashboardRevision,
    },
  });

  if (!res.success) {
    return { success: false, error: res.error || "Failed to update maintenance banner." };
  }
  maintenanceCache = null;

  try {
    revalidatePath("/dashboard", "layout");
    revalidatePath("/login");
  } catch {
    // ignore outside request context
  }

  const fresh = await getMaintenanceBannerAction();
  return { success: true, data: fresh };
}
