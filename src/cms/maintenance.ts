import type { Core } from '@strapi/strapi';
import { isAzureCloud } from '../db-target';

export interface MaintenanceState {
  enabled: boolean;
  blockAccess: boolean;
  message: string;
  source: 'manual' | 'deployment';
  updatedAt: string;
  updatedBy: string;
  lastStrapiRevision: string | null;
  dismissedDashboardRevisions: string[];
}

export const DEFAULT_DEPLOY_MAINTENANCE_MESSAGE =
  "We're rolling out a quick update to LearnSteer CMS with the latest improvements. Things will be back to normal in a moment - thank you for your patience!";

export const DEFAULT_MANUAL_MAINTENANCE_MESSAGE =
  'Scheduled maintenance is in progress. Please save your work and avoid major edits until maintenance completes.';

export const DEFAULT_LOCKDOWN_MAINTENANCE_MESSAGE =
  'Dashboard access is temporarily paused for maintenance. Your session is safe - please wait until maintenance completes.';

function getStore(strapi: Core.Strapi) {
  return strapi.store({ type: 'core', name: 'learnsteer-cms', key: 'maintenance' });
}

function normalizeState(raw: unknown): MaintenanceState {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    enabled: Boolean(obj.enabled),
    blockAccess: Boolean(obj.enabled && obj.blockAccess),
    message: typeof obj.message === 'string' ? obj.message : '',
    source: obj.source === 'deployment' ? 'deployment' : 'manual',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : '',
    updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy : '',
    lastStrapiRevision:
      typeof obj.lastStrapiRevision === 'string' && obj.lastStrapiRevision.trim()
        ? obj.lastStrapiRevision.trim()
        : null,
    dismissedDashboardRevisions: Array.isArray(obj.dismissedDashboardRevisions)
      ? obj.dismissedDashboardRevisions.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      : [],
  };
}

export async function getMaintenanceState(strapi: Core.Strapi): Promise<MaintenanceState> {
  const store = getStore(strapi);
  const raw = await store.get({});
  return normalizeState(raw);
}

export async function setMaintenanceState(
  strapi: Core.Strapi,
  input: {
    enabled: boolean;
    blockAccess?: boolean;
    message?: string;
    updatedBy: string;
    source?: 'manual' | 'deployment';
    dashboardRevision?: string | null;
    lastStrapiRevision?: string | null;
  }
): Promise<MaintenanceState> {
  const existing = await getMaintenanceState(strapi);
  const enabled = Boolean(input.enabled);
  const blockAccess = enabled
    ? input.blockAccess !== undefined
      ? Boolean(input.blockAccess)
      : existing.blockAccess
    : false;
  const source: 'manual' | 'deployment' = input.source === 'deployment' ? 'deployment' : 'manual';

  let dismissed = [...existing.dismissedDashboardRevisions];
  const dashRev = typeof input.dashboardRevision === 'string' ? input.dashboardRevision.trim() : '';
  if (!enabled && dashRev) {
    dismissed = Array.from(new Set([...dismissed, dashRev])).slice(-20);
  }

  const trimmedInputMsg = typeof input.message === 'string' ? input.message.trim() : '';
  let message = existing.message;
  if (trimmedInputMsg) {
    message = trimmedInputMsg;
  } else if (enabled && !message) {
    message = blockAccess
      ? DEFAULT_LOCKDOWN_MAINTENANCE_MESSAGE
      : source === 'deployment'
        ? DEFAULT_DEPLOY_MAINTENANCE_MESSAGE
        : DEFAULT_MANUAL_MAINTENANCE_MESSAGE;
  }

  const next: MaintenanceState = {
    enabled,
    blockAccess,
    message,
    source,
    updatedAt: new Date().toISOString(),
    updatedBy: input.updatedBy,
    lastStrapiRevision:
      input.lastStrapiRevision !== undefined ? input.lastStrapiRevision : existing.lastStrapiRevision,
    dismissedDashboardRevisions: dismissed,
  };

  const store = getStore(strapi);
  await store.set({ value: next });
  return next;
}

export async function syncMaintenanceOnAzureBoot(strapi: Core.Strapi): Promise<void> {
  try {
    if (!isAzureCloud()) return;
    if (process.env.AUTO_MAINTENANCE_ON_DEPLOY === 'false') return;

    const rev = process.env.CONTAINER_APP_REVISION?.trim() || process.env.WEBSITE_INSTANCE_ID?.trim() || '';
    if (!rev) return;

    const current = await getMaintenanceState(strapi);
    if (current.lastStrapiRevision !== rev) {
      await setMaintenanceState(strapi, {
        enabled: true,
        blockAccess: false,
        message: DEFAULT_DEPLOY_MAINTENANCE_MESSAGE,
        updatedBy: 'Azure Deployment',
        source: 'deployment',
        lastStrapiRevision: rev,
      });
      strapi.log.info(`[maintenance] Auto-enabled maintenance banner for new Azure Strapi revision: ${rev}`);
    }
  } catch (err) {
    strapi.log.warn('[maintenance] Failed to sync maintenance banner on Azure boot:', err);
  }
}
