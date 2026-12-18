import type { Core } from '@strapi/strapi';
import { verifySession } from './session';
import { CACHE_KEYS, cacheWrap, invalidateUsersCache } from './cache';

/** 5-tier CMS role model: Super Administrator > Administrator = Developer > Content Approver > Content Creator. */
export type CmsRole = 'Super Administrator' | 'Administrator' | 'Developer' | 'Content Approver' | 'Content Creator';
export type CmsPermission =
  | 'accounts_management'
  | 'admin_account_creation'
  | 'approve_contents'
  | 'curriculum_levels_creation';

export const ALL_PERMISSIONS: CmsPermission[] = [
  'accounts_management',
  'admin_account_creation',
  'approve_contents',
  'curriculum_levels_creation',
];

/** Strapi admin role code <-> CMS role name. Administrator and Developer use strapi-editor + roleOverride. */
export const ROLE_CODES: Record<CmsRole, string> = {
  'Super Administrator': 'strapi-super-admin',
  Administrator: 'strapi-editor',
  Developer: 'strapi-editor',
  'Content Approver': 'strapi-editor',
  'Content Creator': 'strapi-author',
};

export interface AdminUserRow {
  id: number;
  firstname?: string | null;
  lastname?: string | null;
  username?: string | null;
  email: string;
  isActive: boolean;
  blocked?: boolean;
  createdAt?: string;
  updatedAt?: string;
  roles?: { id: number; code: string; name: string }[];
}

/** Bump this version whenever new CMS features are deployed so all users go through the updated simulation. */
export const CURRENT_SIMULATION_VERSION = '2026.12.05-v2';

export interface CmsSession {
  userId: number;
  email: string;
  name: string;
  role: CmsRole;
  avatar?: string | null;
  permissions: CmsPermission[];
  department: string;
  simulationCompleted: boolean;
  simulationVersion: string | null;
}

export type StaffProfile = {
  avatar?: string | null;
  department?: string | null;
  permissions?: unknown;
  roleOverride?: 'Administrator' | 'Developer' | null;
  approvalStatus?: 'approved' | 'pending' | 'rejected' | null;
  simulationCompleted?: boolean | null;
  simulationVersion?: string | null;
  lastActiveAt?: string | null;
  isDeleted?: boolean | null;
};

export function isSimulationUpToDate(profile?: StaffProfile): boolean {
  return Boolean(profile?.simulationCompleted && profile?.simulationVersion === CURRENT_SIMULATION_VERSION);
}

export function roleOf(user: AdminUserRow, profile?: StaffProfile): CmsRole {
  const codes = new Set((user.roles || []).map((r) => r.code));
  if (codes.has('strapi-super-admin')) return 'Super Administrator';
  if (profile?.roleOverride === 'Developer') return 'Developer';
  if (profile?.roleOverride === 'Administrator') return 'Administrator';
  if (codes.has('strapi-editor')) return 'Content Approver';
  return 'Content Creator';
}

export function displayName(user: AdminUserRow): string {
  const full = [user.firstname, user.lastname].filter(Boolean).join(' ').trim();
  return full || user.username || user.email.split('@')[0];
}

export function splitName(name: string): { firstname: string; lastname: string | null } {
  const parts = name.trim().split(/\s+/);
  return { firstname: parts[0] || name.trim(), lastname: parts.slice(1).join(' ') || null };
}

export async function getProfiles(strapi: Core.Strapi, ids: number[]): Promise<Map<number, StaffProfile>> {
  if (ids.length === 0) return new Map();
  const rows = (await strapi.db.query('api::staff-profile.staff-profile').findMany({
    where: { adminUserId: { $in: ids } },
  })) as (StaffProfile & { adminUserId: number })[];
  return new Map(rows.map((r) => [r.adminUserId, r]));
}

export async function upsertProfile(strapi: Core.Strapi, adminUserId: number, data: StaffProfile) {
  const q = strapi.db.query('api::staff-profile.staff-profile');
  const existing = await q.findOne({ where: { adminUserId } });
  if (existing) {
    await q.update({ where: { id: existing.id }, data });
  } else {
    // documentId is required by Strapi 5 for rows created through the query engine.
    await strapi.documents('api::staff-profile.staff-profile').create({ data: { adminUserId, ...data } as any });
  }
  await invalidateUsersCache(adminUserId);
}

const ACTIVITY_THROTTLE_MS = 5 * 60 * 1000;
const lastTouchedMap = new Map<number, number>();

export async function touchUserActivity(strapi: Core.Strapi, adminUserId: number, force = false): Promise<void> {
  const now = Date.now();
  const prev = lastTouchedMap.get(adminUserId) || 0;
  if (!force && now - prev < ACTIVITY_THROTTLE_MS) return;
  lastTouchedMap.set(adminUserId, now);
  try {
    await upsertProfile(strapi, adminUserId, { lastActiveAt: new Date(now).toISOString() });
  } catch {
    // non-fatal
  }
}

export function permissionsFor(role: CmsRole, profile?: StaffProfile): CmsPermission[] {
  const stored = Array.isArray(profile?.permissions)
    ? (profile!.permissions as string[]).filter((p): p is CmsPermission => ALL_PERMISSIONS.includes(p as CmsPermission))
    : null;
  if (stored && stored.length > 0) return stored;
  if (role === 'Super Administrator') return [...ALL_PERMISSIONS];
  if (role === 'Administrator' || role === 'Developer') {
    return ['accounts_management', 'approve_contents', 'curriculum_levels_creation'];
  }
  if (role === 'Content Approver') return ['approve_contents'];
  return [];
}

export function toSession(user: AdminUserRow, profile?: StaffProfile): CmsSession {
  const role = roleOf(user, profile);
  return {
    userId: user.id,
    email: user.email,
    name: displayName(user),
    role,
    avatar: profile?.avatar ?? null,
    permissions: permissionsFor(role, profile),
    department: profile?.department || 'Academic Operations',
    simulationCompleted: isSimulationUpToDate(profile),
    simulationVersion: profile?.simulationVersion ?? null,
  };
}

// ---- permission checks ----
export const canManageUsers = (s: CmsSession) =>
  (s.role === 'Super Administrator' && s.permissions.includes('accounts_management')) ||
  s.role === 'Administrator' ||
  s.role === 'Developer';

export const canCreateAdmins = (s: CmsSession) =>
  s.role === 'Super Administrator' && s.permissions.includes('admin_account_creation');

/** Super Admins manage all roles; Administrators and Developers manage Creators and Approvers only (cannot deactivate/delete/demote Admins or Developers). */
export const canManageTargetRole = (actor: CmsSession, targetRole: CmsRole): boolean => {
  if (actor.role === 'Super Administrator') return true;
  if (actor.role === 'Administrator' || actor.role === 'Developer') {
    return targetRole === 'Content Creator' || targetRole === 'Content Approver';
  }
  return false;
};

/**
 * Single helper for creating or assigning a role:
 * - Super Administrator requires Super Admin + admin_account_creation.
 * - Administrator & Developer require (Super Admin or Developer) + admin_account_creation.
 * - Content Creator & Content Approver require canManageUsers (Super Admin, Admin, or Developer).
 */
export const canAssignRole = (actor: CmsSession, role: CmsRole): boolean => {
  if (role === 'Super Administrator') {
    return actor.role === 'Super Administrator' && actor.permissions.includes('admin_account_creation');
  }
  if (role === 'Administrator' || role === 'Developer') {
    return (
      (actor.role === 'Super Administrator' || actor.role === 'Developer') &&
      actor.permissions.includes('admin_account_creation')
    );
  }
  return canManageUsers(actor);
};

/** All roles (except students) can create & edit content. */
export const canDirectlyEdit = (s: CmsSession) =>
  s.role === 'Super Administrator' ||
  s.role === 'Administrator' ||
  s.role === 'Developer' ||
  s.role === 'Content Approver' ||
  s.role === 'Content Creator';

/** Creators CANNOT approve; Approvers, Administrators, Developers, and Super Admins CAN. */
export const canApproveContent = (s: CmsSession) =>
  s.role === 'Content Approver' ||
  s.role === 'Administrator' ||
  s.role === 'Developer' ||
  (s.role === 'Super Administrator' && s.permissions.includes('approve_contents'));

export async function loadAdminUser(strapi: Core.Strapi, id: number): Promise<AdminUserRow | null> {
  return cacheWrap(`${CACHE_KEYS.USER_PREFIX}${id}`, 30, async () => {
    return (await strapi.db.query('admin::user').findOne({ where: { id }, populate: ['roles'] })) as AdminUserRow | null;
  });
}

export function cmsAuth(strapi: Core.Strapi) {
  return async (ctx: any, next: () => Promise<unknown>) => {
    const header: string = ctx.request.header.authorization || '';
    const [scheme, token] = header.split(/\s+/);
    const payload = scheme?.toLowerCase() === 'bearer' ? verifySession(token) : null;
    if (!payload) return ctx.unauthorized('You must be signed in.');

    const user = await loadAdminUser(strapi, payload.uid);
    if (!user || user.isActive !== true || user.blocked) return ctx.unauthorized('You must be signed in.');

    const profile = await cacheWrap(`${CACHE_KEYS.PROFILE_PREFIX}${user.id}`, 30, async () => {
      return (await getProfiles(strapi, [user.id])).get(user.id) ?? null;
    });
    ctx.state.user = user;
    ctx.state.cms = toSession(user, profile ?? undefined);
    void touchUserActivity(strapi, user.id);
    return next();
  };
}

export async function roleIdFor(strapi: Core.Strapi, role: CmsRole): Promise<number> {
  const row = await strapi.db.query('admin::role').findOne({ where: { code: ROLE_CODES[role] } });
  if (!row) throw new Error(`Strapi admin role ${ROLE_CODES[role]} not found.`);
  return row.id;
}
