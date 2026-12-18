import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import { CACHE_KEYS, cacheGet, cacheSet, cacheWrap, invalidateUsersCache } from '../../../cms/cache';
import * as curriculum from '../../../cms/curriculum';
import { sendLoggedEmail } from '../../../cms/mail';
import { getMaintenanceState, setMaintenanceState } from '../../../cms/maintenance';
import { generateTempPassword, signSession, SESSION_MAX_AGE_SECONDS } from '../../../cms/session';
import { welcomeEmail } from '../../../cms/templates';
import {
  AdminUserRow,
  CmsRole,
  CmsSession,
  ALL_PERMISSIONS,
  CURRENT_SIMULATION_VERSION,
  canAssignRole,
  canCreateAdmins,
  canManageTargetRole,
  canManageUsers,
  displayName,
  getProfiles,
  isSimulationUpToDate,
  loadAdminUser,
  roleIdFor,
  roleOf,
  splitName,
  toSession,
  touchUserActivity,
  upsertProfile,
} from '../../../cms/users';
import { syncAll } from '../../../sync/student-sync';

/**
 * Backend for the LearnSteer dashboard (dashboard/, the Next.js UI carried over
 * from the old CMS). Every route except login/forgot-password goes through
 * cmsAuth (see routes/cms.ts), which sets ctx.state.cms.
 */

const ROLES: CmsRole[] = ['Super Administrator', 'Administrator', 'Developer', 'Content Approver', 'Content Creator'];
const SIGNUP_ROLES: CmsRole[] = ['Content Creator', 'Content Approver'];

// Login throttle: 10 failed attempts per email+IP per 15 minutes (in memory, per instance).
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 10;
const loginFailures = new Map<string, { count: number; first: number }>();
function tooManyAttempts(key: string) {
  const e = loginFailures.get(key);
  if (!e) return false;
  if (Date.now() - e.first > LOGIN_WINDOW_MS) {
    loginFailures.delete(key);
    return false;
  }
  return e.count >= LOGIN_MAX_FAILURES;
}
function recordFailure(key: string) {
  const e = loginFailures.get(key);
  if (!e || Date.now() - e.first > LOGIN_WINDOW_MS) loginFailures.set(key, { count: 1, first: Date.now() });
  else e.count++;
}
const INVALID_CREDENTIALS = 'Invalid email or password.';

type Ctx = any;
const session = (ctx: Ctx): CmsSession => ctx.state.cms;

/** Turns thrown Strapi errors into { success:false, error } with the right HTTP status. */
async function run(ctx: Ctx, fn: () => Promise<unknown>) {
  try {
    const data = await fn();
    ctx.body = { success: true, data: data ?? null };
  } catch (err: any) {
    const status =
      err instanceof errors.ForbiddenError ? 403 : err instanceof errors.NotFoundError ? 404 : err instanceof errors.ApplicationError ? 400 : 500;
    if (status === 500) strapi.log.error(err);
    ctx.status = status;
    ctx.body = { success: false, error: status === 500 ? 'Something went wrong.' : err.message };
  }
}

function mapUser(u: AdminUserRow, profile?: any) {
  const s = toSession(u, profile);
  const isPending = profile?.approvalStatus === 'pending' && !u.isActive;
  const lastActiveRaw = profile?.lastActiveAt || u.updatedAt || null;
  const lastActiveFormatted = lastActiveRaw
    ? new Date(lastActiveRaw).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
  return {
    id: u.id,
    email: u.email,
    fullName: [u.firstname, u.lastname].filter(Boolean).join(' ') || null,
    name: s.name,
    role: s.role,
    avatar: s.avatar,
    permissions: s.permissions,
    status: isPending ? 'Pending' : u.isActive ? 'Active' : 'Inactive',
    approvalStatus: profile?.approvalStatus || 'approved',
    simulationCompleted: isSimulationUpToDate(profile),
    simulationVersion: profile?.simulationVersion ?? null,
    department: profile?.department || 'General Academic',
    contentCount: 0,
    lastActive: lastActiveFormatted,
    lastActiveAt: lastActiveRaw ? new Date(lastActiveRaw).toISOString() : null,
    createdAt: u.createdAt ? new Date(u.createdAt).toISOString().split('T')[0] : '',
    deletedAt: u.isActive ? null : u.updatedAt ?? null,
  };
}

function cleanPermissions(p: unknown) {
  return Array.isArray(p) ? p.filter((x) => (ALL_PERMISSIONS as string[]).includes(x)) : [];
}

async function setPassword(strapi: Core.Strapi, id: number, password: string) {
  await strapi.service('admin::user').updateById(id, { password, isActive: true, registrationToken: null });
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  // ---------------------------------------------------------------- auth
  async login(ctx: Ctx) {
    const email = String(ctx.request.body?.email ?? '').trim().toLowerCase();
    const password = String(ctx.request.body?.password ?? '');
    if (!email || !password) {
      ctx.status = 400;
      ctx.body = { success: false, error: 'Email and password are required.' };
      return;
    }
    const throttleKey = `${email}|${ctx.request.ip}`;
    if (tooManyAttempts(throttleKey)) {
      ctx.status = 429;
      ctx.body = { success: false, error: 'Too many failed sign-in attempts. Try again in 15 minutes.' };
      return;
    }
    const [, user] = await strapi.service('admin::auth').checkCredentials({ email, password });
    if (user && user.isActive !== true && !user.blocked) {
      const p = (await getProfiles(strapi, [user.id])).get(user.id);
      if (p?.approvalStatus === 'pending') {
        ctx.status = 403;
        ctx.body = { success: false, error: 'Your account is pending administrator approval. Please wait until an Admin activates your account.' };
        return;
      }
    }
    // Same message for unknown email, deactivated account and wrong password.
    if (!user || user.isActive !== true || user.blocked) {
      recordFailure(throttleKey);
      ctx.status = 401;
      ctx.body = { success: false, error: INVALID_CREDENTIALS };
      return;
    }
    loginFailures.delete(throttleKey);
    const full = await loadAdminUser(strapi, user.id);
    const profile = (await getProfiles(strapi, [user.id])).get(user.id);
    const userSession = toSession(full!, profile);
    const maintenance = await getMaintenanceState(strapi);
    const isSuperOrDev = userSession.role === 'Super Administrator' || userSession.role === 'Developer';
    if (maintenance.enabled && maintenance.blockAccess && !isSuperOrDev) {
      ctx.status = 503;
      ctx.body = {
        success: false,
        code: 'MAINTENANCE_BLOCKED',
        error: maintenance.message || 'Dashboard login is temporarily paused for maintenance. Please try again shortly.',
      };
      return;
    }
    await touchUserActivity(strapi, user.id, true);
    ctx.body = {
      success: true,
      token: signSession(user.id),
      maxAge: SESSION_MAX_AGE_SECONDS,
      user: userSession,
    };
  },

  async signup(ctx: Ctx) {
    const input = ctx.request.body || {};
    const name = String(input.name ?? '').trim();
    const email = String(input.email ?? '').trim().toLowerCase();
    const password = String(input.password ?? '');
    const department = String(input.department ?? '').trim() || 'Academic Operations';
    const requestedRole: CmsRole = SIGNUP_ROLES.includes(input.requestedRole) ? input.requestedRole : 'Content Creator';

    if (!name || name.length < 2) {
      ctx.status = 400;
      ctx.body = { success: false, error: 'Please enter your full name.' };
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      ctx.status = 400;
      ctx.body = { success: false, error: 'Please enter a valid email address.' };
      return;
    }
    if (password.length < 8) {
      ctx.status = 400;
      ctx.body = { success: false, error: 'Password must be at least 8 characters.' };
      return;
    }

    try {
      const existing = (await strapi.db.query('admin::user').findOne({ where: { email } })) as AdminUserRow | null;
      if (existing) {
        ctx.status = 409;
        ctx.body = { success: false, error: 'An account with this email already exists.' };
        return;
      }
      const roleId = await roleIdFor(strapi, requestedRole);
      const { firstname, lastname } = splitName(name);
      const created = await strapi.service('admin::user').create({
        firstname,
        lastname,
        email,
        password,
        isActive: false,
        roles: [roleId],
      });
      await upsertProfile(strapi, created.id, {
        department,
        approvalStatus: 'pending',
        simulationCompleted: false,
        permissions: requestedRole === 'Content Approver' ? ['approve_contents'] : [],
      });
      ctx.body = {
        success: true,
        message: 'Signup submitted! An Administrator must approve your account before you can sign in.',
      };
    } catch (err: any) {
      strapi.log.error(err);
      ctx.status = 500;
      ctx.body = { success: false, error: err?.message || 'Failed to register account.' };
    }
  },

  async completeSimulation(ctx: Ctx) {
    await run(ctx, async () => {
      const s = session(ctx);
      const body = ctx.request.body || {};
      const version = String(body.simulationVersion || CURRENT_SIMULATION_VERSION);
      const durationSeconds = Number.isFinite(Number(body.durationSeconds)) ? Math.max(0, Math.round(Number(body.durationSeconds))) : null;
      const completedSteps = Number.isFinite(Number(body.completedSteps)) ? Math.max(0, Math.round(Number(body.completedSteps))) : null;
      const totalSteps = Number.isFinite(Number(body.totalSteps)) ? Math.max(0, Math.round(Number(body.totalSteps))) : null;

      await upsertProfile(strapi, s.userId, {
        simulationCompleted: true,
        simulationVersion: version,
      });

      await strapi.documents('api::simulation-log.simulation-log' as any).create({
        data: {
          adminUserId: s.userId,
          userName: s.name,
          userEmail: s.email,
          userRole: s.role,
          simulationVersion: version,
          eventType: 'completed',
          durationSeconds,
          completedSteps,
          totalSteps,
          triggeredBy: s.name,
        },
      });

      return { simulationCompleted: true, simulationVersion: version };
    });
  },

  async me(ctx: Ctx) {
    ctx.body = { success: true, data: session(ctx) };
  },

  async forgotPassword(ctx: Ctx) {
    // Uses Strapi's own reset flow: emails a link to /admin/auth/reset-password.
    const email = String(ctx.request.body?.email ?? '').trim().toLowerCase();
    if (!email) {
      ctx.status = 400;
      ctx.body = { success: false, error: 'Please enter a valid email address.' };
      return;
    }

    const COOLDOWN_SEC = 180; // 3 minutes
    const cooldownKey = `cms:forgot-pwd:${email}`;
    const sentAtMs = await cacheGet<number>(cooldownKey);
    if (sentAtMs) {
      const elapsedSec = Math.floor((Date.now() - sentAtMs) / 1000);
      const remaining = Math.max(1, COOLDOWN_SEC - elapsedSec);
      const mins = Math.floor(remaining / 60);
      const secs = remaining % 60;
      const waitLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
      ctx.status = 429;
      ctx.body = {
        success: false,
        code: 'RATE_LIMITED',
        retryAfterSeconds: remaining,
        error: `A password reset email was already sent. Please wait ${waitLabel} before trying again.`,
      };
      return;
    }

    // Set cooldown immediately to guard against rapid double-clicks / concurrent requests
    await cacheSet(cooldownKey, Date.now(), COOLDOWN_SEC);

    const known = await strapi.db.query('admin::user').findOne({ where: { email, isActive: true }, populate: ['roles'] });
    if (known) {
      const smtp = !!process.env.SMTP_HOST;
      let error: string | null = smtp ? null : 'SMTP not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS)';
      if (smtp) {
        try {
          await strapi.service('admin::auth').forgotPassword({ email });
        } catch (err) {
          error = err instanceof Error ? err.message : String(err);
          strapi.log.warn(`[cms] forgot-password: ${error}`);
        }
      }
      await strapi.documents('api::email-log.email-log').create({
        data: {
          recipient: email,
          recipientRole: roleOf(known as AdminUserRow),
          subject: 'Reset password',
          eventType: 'Password Reset Request',
          status: error ? 'Failed' : 'Delivered',
          error,
        } as any,
      });
    }
    // Always the same answer, so the form can't be used to discover accounts.
    ctx.body = { success: true };
  },

  async updateAvatar(ctx: Ctx) {
    await run(ctx, async () => {
      const avatar = ctx.request.body?.avatarUrl ? String(ctx.request.body.avatarUrl) : null;
      await upsertProfile(strapi, session(ctx).userId, { avatar });
    });
  },

  async changePassword(ctx: Ctx) {
    await run(ctx, async () => {
      const { currentPassword, newPassword } = ctx.request.body || {};
      if (!newPassword || String(newPassword).length < 8) {
        throw new errors.ValidationError('New password must be at least 8 characters');
      }
      const user = (await strapi.db.query('admin::user').findOne({ where: { id: session(ctx).userId } })) as any;
      const valid = user && (await strapi.service('admin::auth').validatePassword(String(currentPassword ?? ''), user.password));
      if (!valid) throw new errors.ValidationError('Incorrect current password');
      await strapi.service('admin::user').updateById(user.id, { password: String(newPassword) });
    });
  },

  // ---------------------------------------------------------------- users
  async listUsers(ctx: Ctx) {
    await run(ctx, async () => {
      return cacheWrap(CACHE_KEYS.USERS, 30, async () => {
        const users = (await strapi.db.query('admin::user').findMany({
          orderBy: { createdAt: 'desc' },
          populate: ['roles'],
        })) as AdminUserRow[];
        const profiles = await getProfiles(strapi, users.map((u) => u.id));
        return users
          .filter((u) => !profiles.get(u.id)?.isDeleted)
          .map((u) => mapUser(u, profiles.get(u.id)));
      });
    });
  },

  async createUser(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to perform this action.');
    const input = ctx.request.body || {};
    const role: CmsRole = ROLES.includes(input.role) ? input.role : 'Content Creator';
    if (!canAssignRole(s, role)) {
      ctx.body = { success: false, error: `You do not have permission to create ${role} accounts.` };
      return;
    }
    const email = String(input.email ?? '').trim().toLowerCase();
    const name = String(input.name ?? '').trim();
    if (!email || !name) {
      ctx.body = { success: false, error: 'Name and email are required.' };
      return;
    }

    try {
      const roleId = await roleIdFor(strapi, role);
      const { firstname, lastname } = splitName(name);
      const existing = (await strapi.db.query('admin::user').findOne({ where: { email }, populate: ['roles'] })) as AdminUserRow | null;
      let userId: number;
      if (existing) {
        if (existing.isActive) {
          ctx.body = { success: false, error: `A user with email "${email}" already exists.` };
          return;
        }
        const existingProfile = (await getProfiles(strapi, [existing.id])).get(existing.id);
        const existingRole = roleOf(existing, existingProfile);
        if (!canManageTargetRole(s, existingRole)) {
          ctx.status = 403;
          ctx.body = { success: false, error: `You do not have permission to reactivate ${existingRole} accounts.` };
          return;
        }
        // Previously deactivated: reactivate with the new details.
        await strapi.service('admin::user').updateById(existing.id, { firstname, lastname, roles: [roleId] });
        userId = existing.id;
      } else {
        const created = await strapi.service('admin::user').create({ firstname, lastname, email, roles: [roleId] });
        userId = created.id;
      }
      const tempPassword = generateTempPassword();
      await setPassword(strapi, userId, tempPassword);
      await upsertProfile(strapi, userId, {
        department: input.department || null,
        roleOverride: role === 'Administrator' ? 'Administrator' : role === 'Developer' ? 'Developer' : null,
        approvalStatus: 'approved',
        simulationCompleted: false,
        permissions:
          role === 'Super Administrator'
            ? cleanPermissions(input.permissions)
            : role === 'Administrator' || role === 'Developer'
              ? ['accounts_management', 'approve_contents', 'curriculum_levels_creation']
              : role === 'Content Approver'
                ? ['approve_contents']
                : [],
      });

      const mail = await sendLoggedEmail(strapi, {
        to: email,
        recipientRole: role,
        subject: `Welcome to LearnSteer CMS — Your ${role} Account`,
        eventType: 'New Account Created',
        html: welcomeEmail({ name, email, role, tempPassword }),
        metadata: { invitedBy: s.name, role },
      });
      const user = await loadAdminUser(strapi, userId);
      const profile = (await getProfiles(strapi, [userId])).get(userId);
      ctx.body = { success: true, data: mapUser(user!, profile), emailSent: mail.success, emailError: mail.error };
    } catch (err: any) {
      strapi.log.error(err);
      ctx.body = { success: false, error: err?.message || 'Failed to create user' };
    }
  },

  async resendWelcome(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to perform this action.');
    await run(ctx, async () => {
      const id = Number(ctx.params.id);
      const user = await loadAdminUser(strapi, id);
      if (!user) throw new errors.NotFoundError('User not found');
      const profile = (await getProfiles(strapi, [id])).get(id);
      const role = roleOf(user, profile);
      if (!canManageTargetRole(s, role)) {
        throw new errors.ForbiddenError(`You do not have permission to reset credentials for ${role} accounts.`);
      }
      const tempPassword = generateTempPassword();
      await setPassword(strapi, user.id, tempPassword);
      const mail = await sendLoggedEmail(strapi, {
        to: user.email,
        recipientRole: role,
        subject: `LearnSteer CMS — Your Login Credentials (${role})`,
        eventType: 'New Account Created',
        html: welcomeEmail({ name: displayName(user), email: user.email, role, tempPassword }),
        metadata: { resentBy: s.name },
      });
      if (!mail.success) throw new errors.ApplicationError(mail.error || 'Failed to send email via SMTP');
    });
  },

  async approveUser(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to perform this action.');
    await run(ctx, async () => {
      const id = Number(ctx.params.id);
      const user = await loadAdminUser(strapi, id);
      if (!user) throw new errors.NotFoundError('User not found');
      const profile = (await getProfiles(strapi, [id])).get(id);
      const targetRole = roleOf(user, profile);
      if (!canManageTargetRole(s, targetRole)) {
        throw new errors.ForbiddenError(`You do not have permission to approve ${targetRole} accounts.`);
      }
      await strapi.service('admin::user').updateById(id, { isActive: true, blocked: false });
      await upsertProfile(strapi, id, { approvalStatus: 'approved', simulationCompleted: false });
      await sendLoggedEmail(strapi, {
        to: user.email,
        recipientRole: targetRole,
        subject: 'Your LearnSteer CMS Account Has Been Approved',
        eventType: 'New Account Created',
        html: `<p>Hi ${displayName(user)},</p><p>Your LearnSteer CMS account (<strong>${targetRole}</strong>) has been approved by ${s.name}. You can now sign in with the password you created during signup.</p>`,
        metadata: { approvedBy: s.name, role: targetRole },
      });
    });
  },

  async setUserSimulation(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to perform this action.');
    await run(ctx, async () => {
      const id = Number(ctx.params.id);
      const user = await loadAdminUser(strapi, id);
      if (!user) throw new errors.NotFoundError('User not found');
      const profile = (await getProfiles(strapi, [id])).get(id);
      const targetRole = roleOf(user, profile);
      if (id !== s.userId && !canManageTargetRole(s, targetRole)) {
        throw new errors.ForbiddenError(`You do not have permission to manage ${targetRole} accounts.`);
      }
      // enabled=true means simulation will run on next login (simulationCompleted=false)
      const enabled = Boolean(ctx.request.body?.enabled);
      await upsertProfile(strapi, id, {
        simulationCompleted: !enabled,
        simulationVersion: enabled ? null : CURRENT_SIMULATION_VERSION,
      });
      await strapi.documents('api::simulation-log.simulation-log' as any).create({
        data: {
          adminUserId: id,
          userName: displayName(user),
          userEmail: user.email,
          userRole: targetRole,
          simulationVersion: CURRENT_SIMULATION_VERSION,
          eventType: enabled ? 're_enabled' : 'marked_done',
          triggeredBy: s.name,
        },
      });
      return { simulationCompleted: !enabled, simulationVersion: enabled ? null : CURRENT_SIMULATION_VERSION };
    });
  },

  async simulationLogs(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to view simulation logs.');
    await run(ctx, async () => {
      const [logs, users] = await Promise.all([
        strapi.db.query('api::simulation-log.simulation-log' as any).findMany({
          orderBy: { createdAt: 'desc' },
          limit: 250,
        }) as Promise<any[]>,
        strapi.db.query('admin::user').findMany({
          where: { isActive: true },
          populate: ['roles'],
        }) as Promise<AdminUserRow[]>,
      ]);
      const profiles = await getProfiles(strapi, users.map((u) => u.id));
      const completedCurrent = users.filter((u) => isSimulationUpToDate(profiles.get(u.id))).length;
      const pendingCurrent = users.length - completedCurrent;
      const totalCompletions = logs.filter((l) => l.eventType === 'completed').length;

      return {
        currentVersion: CURRENT_SIMULATION_VERSION,
        stats: {
          activeUsers: users.length,
          completedCurrent,
          pendingCurrent,
          totalCompletions,
        },
        logs: logs.map((l) => ({
          id: l.id,
          adminUserId: l.adminUserId,
          userName: l.userName,
          userEmail: l.userEmail,
          userRole: l.userRole,
          simulationVersion: l.simulationVersion,
          eventType: l.eventType,
          durationSeconds: l.durationSeconds ?? null,
          completedSteps: l.completedSteps ?? null,
          totalSteps: l.totalSteps ?? null,
          triggeredBy: l.triggeredBy ?? null,
          createdAt: l.createdAt ? new Date(l.createdAt).toISOString() : null,
        })),
      };
    });
  },

  async resetAllSimulations(ctx: Ctx) {
    const s = session(ctx);
    if (s.role !== 'Super Administrator' && s.role !== 'Developer') {
      return ctx.forbidden('Only Super Administrators and Developers can reset simulations for all users.');
    }
    await run(ctx, async () => {
      const profiles = (await strapi.db.query('api::staff-profile.staff-profile').findMany({})) as any[];
      for (const p of profiles) {
        await strapi.db.query('api::staff-profile.staff-profile').update({
          where: { id: p.id },
          data: { simulationCompleted: false, simulationVersion: null },
        });
      }
      await invalidateUsersCache();
      await strapi.documents('api::simulation-log.simulation-log' as any).create({
        data: {
          adminUserId: s.userId,
          userName: s.name,
          userEmail: s.email,
          userRole: s.role,
          simulationVersion: CURRENT_SIMULATION_VERSION,
          eventType: 'reset_all',
          triggeredBy: s.name,
          metadata: { affectedProfiles: profiles.length },
        },
      });
      return { resetCount: profiles.length, currentVersion: CURRENT_SIMULATION_VERSION };
    });
  },

  async toggleUserStatus(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to perform this action.');
    await run(ctx, async () => {
      const id = Number(ctx.params.id);
      if (id === s.userId) throw new errors.ValidationError('You cannot deactivate your own account.');
      const user = await loadAdminUser(strapi, id);
      if (!user) throw new errors.NotFoundError('User not found');
      const profile = (await getProfiles(strapi, [id])).get(id);
      const targetRole = roleOf(user, profile);
      if (!canManageTargetRole(s, targetRole)) {
        throw new errors.ForbiddenError(`You do not have permission to manage ${targetRole} accounts.`);
      }
      await strapi.service('admin::user').updateById(id, { isActive: !user.isActive });
      if (!user.isActive && profile?.approvalStatus === 'pending') {
        await upsertProfile(strapi, id, { approvalStatus: 'approved' });
      }
    });
  },

  async changeUserRole(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to perform this action.');
    await run(ctx, async () => {
      const role = ctx.request.body?.role as CmsRole;
      if (!ROLES.includes(role)) throw new errors.ValidationError('Invalid role');
      const id = Number(ctx.params.id);
      if (id === s.userId) {
        throw new errors.ValidationError('You cannot change your own role.');
      }
      if (!canAssignRole(s, role)) {
        throw new errors.ForbiddenError(`You do not have permission to assign the ${role} role.`);
      }
      const existing = await loadAdminUser(strapi, id);
      if (!existing) throw new errors.NotFoundError('User not found');
      const existingProfile = (await getProfiles(strapi, [id])).get(id);
      if (!canManageTargetRole(s, roleOf(existing, existingProfile))) {
        throw new errors.ForbiddenError('You do not have permission to change this user\'s role.');
      }
      await strapi.service('admin::user').updateById(id, { roles: [await roleIdFor(strapi, role)] });
      await upsertProfile(strapi, id, {
        roleOverride: role === 'Administrator' ? 'Administrator' : role === 'Developer' ? 'Developer' : null,
        permissions:
          role === 'Super Administrator'
            ? [...ALL_PERMISSIONS]
            : role === 'Administrator' || role === 'Developer'
              ? ['accounts_management', 'approve_contents', 'curriculum_levels_creation']
              : role === 'Content Approver'
                ? ['approve_contents']
                : [],
      });
    });
  },

  async deleteUser(ctx: Ctx) {
    const s = session(ctx);
    if (s.role !== 'Super Administrator' && s.role !== 'Administrator' && s.role !== 'Developer') {
      return ctx.forbidden('Only Super Administrators, Administrators, and Developers can delete user profiles.');
    }
    await run(ctx, async () => {
      const id = Number(ctx.params.id);
      if (id === s.userId) throw new errors.ValidationError('You cannot delete your own account.');
      const existing = await loadAdminUser(strapi, id);
      if (!existing) throw new errors.NotFoundError('User not found');
      const existingProfile = (await getProfiles(strapi, [id])).get(id);
      if (!canManageTargetRole(s, roleOf(existing, existingProfile))) {
        throw new errors.ForbiddenError('You do not have permission to delete this user.');
      }
      await strapi.service('admin::user').updateById(id, { isActive: false, blocked: true });
      await upsertProfile(strapi, id, { isDeleted: true });
      await invalidateUsersCache(id);
    });
  },

  // ---------------------------------------------------------------- curriculum
  async hierarchy(ctx: Ctx) {
    await run(ctx, () => curriculum.getHierarchy(strapi));
  },
  async contentItems(ctx: Ctx) {
    await run(ctx, () => curriculum.getContentItems(strapi));
  },
  async quizzes(ctx: Ctx) {
    const summary = String(ctx.query?.summary || '').toLowerCase() === 'true';
    await run(ctx, () => (summary ? curriculum.getQuizzesSummary(strapi) : curriculum.getQuizzes(strapi)));
  },
  async quizById(ctx: Ctx) {
    await run(ctx, () => curriculum.getQuizById(strapi, ctx.params.id));
  },
  async createSubject(ctx: Ctx) {
    await run(ctx, () => curriculum.createSubject(strapi, session(ctx), ctx.request.body || {}));
  },
  async updateSubject(ctx: Ctx) {
    await run(ctx, () => curriculum.updateSubject(strapi, session(ctx), ctx.params.id, ctx.request.body || {}));
  },
  async createUnit(ctx: Ctx) {
    await run(ctx, () => curriculum.createUnit(strapi, session(ctx), ctx.request.body || {}));
  },
  async updateUnit(ctx: Ctx) {
    await run(ctx, () => curriculum.updateUnit(strapi, session(ctx), ctx.params.id, ctx.request.body || {}));
  },
  async createLesson(ctx: Ctx) {
    await run(ctx, () => curriculum.createLesson(strapi, session(ctx), ctx.request.body || {}));
  },
  async updateLesson(ctx: Ctx) {
    await run(ctx, () => curriculum.updateLesson(strapi, session(ctx), ctx.params.id, ctx.request.body || {}));
  },
  async approveLesson(ctx: Ctx) {
    await run(ctx, () => curriculum.approveLesson(strapi, session(ctx), ctx.params.id));
  },
  async publishLesson(ctx: Ctx) {
    await run(ctx, () => curriculum.publishLesson(strapi, session(ctx), ctx.params.id));
  },
  async requestRevision(ctx: Ctx) {
    await run(ctx, () => curriculum.requestRevision(strapi, session(ctx), ctx.params.id, ctx.request.body?.notes));
  },
  async requestUnpublishLesson(ctx: Ctx) {
    await run(ctx, () => curriculum.requestUnpublish(strapi, session(ctx), 'lesson', ctx.params.id, ctx.request.body?.reason));
  },
  async resolveUnpublishLesson(ctx: Ctx) {
    await run(ctx, () => curriculum.resolveUnpublish(strapi, session(ctx), 'lesson', ctx.params.id, ctx.request.body?.approve !== false));
  },
  async setLessonHidden(ctx: Ctx) {
    await run(ctx, () => curriculum.setEntityHidden(strapi, session(ctx), 'lesson', ctx.params.id, ctx.request.body?.hidden !== false));
  },
  async createQuiz(ctx: Ctx) {
    await run(ctx, () => curriculum.createQuiz(strapi, session(ctx), ctx.request.body || {}));
  },
  async updateQuiz(ctx: Ctx) {
    await run(ctx, () => curriculum.updateQuiz(strapi, session(ctx), ctx.params.id, ctx.request.body || {}));
  },
  async requestUnpublishQuiz(ctx: Ctx) {
    await run(ctx, () => curriculum.requestUnpublish(strapi, session(ctx), 'quiz', ctx.params.id, ctx.request.body?.reason));
  },
  async resolveUnpublishQuiz(ctx: Ctx) {
    await run(ctx, () => curriculum.resolveUnpublish(strapi, session(ctx), 'quiz', ctx.params.id, ctx.request.body?.approve !== false));
  },
  async setQuizHidden(ctx: Ctx) {
    await run(ctx, () => curriculum.setEntityHidden(strapi, session(ctx), 'quiz', ctx.params.id, ctx.request.body?.hidden !== false));
  },
  async deleteEntity(ctx: Ctx) {
    await run(ctx, () => curriculum.deleteEntity(strapi, session(ctx), ctx.params.type, ctx.params.id));
  },

  // ---------------------------------------------------------------- emails
  async emailLogs(ctx: Ctx) {
    await run(ctx, async () => {
      const rows = (await strapi.db.query('api::email-log.email-log').findMany({
        orderBy: { createdAt: 'desc' },
        limit: 500,
      })) as any[];
      return rows.map((r) => ({
        id: String(r.id),
        recipient: r.recipient,
        recipientRole: r.recipientRole || '',
        subject: r.subject,
        eventType: r.eventType,
        status: r.status,
        error: r.error,
        timestamp: new Date(r.createdAt).toISOString().slice(0, 16).replace('T', ' '),
        metadata: r.metadata || undefined,
      }));
    });
  },
  async clearEmailLogs(ctx: Ctx) {
    if (session(ctx).role !== 'Super Administrator') return ctx.forbidden('Only a Super Administrator can clear the email log.');
    await run(ctx, async () => {
      await strapi.db.query('api::email-log.email-log').deleteMany({ where: {} });
    });
  },

  // ---------------------------------------------------------------- uploads
  async upload(ctx: Ctx) {
    await run(ctx, async () => {
      const files = ctx.request.files?.file || ctx.request.files?.files;
      if (!files) throw new errors.ValidationError('No file sent.');
      const list = Array.isArray(files) ? files : [files];
      const maxPdfBytes = (Number(process.env.PDF_MAX_MB) || 50) * 1024 * 1024;
      for (const f of list) {
        const type = f.mimetype || f.type || '';
        const isImage = /^image\//.test(type) && !/svg/.test(type);
        const isPdf = type === 'application/pdf';
        if (!isImage && !isPdf) throw new errors.ValidationError('Only image (PNG/JPG/WebP/GIF) or PDF uploads are allowed.');
        if (isImage && (f.size || 0) > 8 * 1024 * 1024) throw new errors.ValidationError('Images must be 8 MB or smaller.');
        if (isPdf && (f.size || 0) > maxPdfBytes) throw new errors.ValidationError(`PDF files must be ${Number(process.env.PDF_MAX_MB) || 50} MB or smaller.`);
      }
      const uploaded = await strapi.plugin('upload').service('upload').upload({ data: {}, files: list });
      const base = (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 1337}`).replace(/\/$/, '');
      return (uploaded as any[]).map((u) => ({
        id: u.id,
        name: u.name,
        url: /^https?:\/\//.test(u.url) ? u.url : `${base}${u.url}`,
        mime: u.mime,
        size: u.size,
      }));
    });
  },

  // ---------------------------------------------------------------- student platform sync
  async syncStudentPlatform(ctx: Ctx) {
    if (session(ctx).role !== 'Super Administrator') return ctx.forbidden('Only a Super Administrator can run a full sync.');
    await run(ctx, () => syncAll(strapi));
  },

  // ---------------------------------------------------------------- system maintenance
  async getMaintenance(ctx: Ctx) {
    await run(ctx, () => getMaintenanceState(strapi));
  },
  async setMaintenance(ctx: Ctx) {
    const s = session(ctx);
    if (s.role !== 'Super Administrator' && s.role !== 'Developer') {
      return ctx.forbidden('Only a Super Administrator or Developer can manage the maintenance banner.');
    }
    const body = ctx.request.body || {};
    const enabled = Boolean(body.enabled);
    const blockAccess = body.blockAccess !== undefined ? Boolean(body.blockAccess) : undefined;
    const message = typeof body.message === 'string' ? body.message.trim() : undefined;
    const dashboardRevision = typeof body.dashboardRevision === 'string' ? body.dashboardRevision.trim() : undefined;
    await run(ctx, () =>
      setMaintenanceState(strapi, {
        enabled,
        blockAccess,
        message,
        updatedBy: s.name || s.email,
        source: 'manual',
        dashboardRevision,
      })
    );
  },
});
