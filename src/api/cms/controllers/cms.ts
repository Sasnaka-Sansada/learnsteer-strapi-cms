import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import * as curriculum from '../../../cms/curriculum';
import { sendLoggedEmail } from '../../../cms/mail';
import { generateTempPassword, signSession, SESSION_MAX_AGE_SECONDS } from '../../../cms/session';
import { welcomeEmail } from '../../../cms/templates';
import {
  AdminUserRow,
  CmsRole,
  CmsSession,
  ALL_PERMISSIONS,
  canCreateAdmins,
  canManageUsers,
  displayName,
  getProfiles,
  loadAdminUser,
  roleIdFor,
  roleOf,
  splitName,
  toSession,
  upsertProfile,
} from '../../../cms/users';
import { syncAll } from '../../../sync/student-sync';

/**
 * Backend for the LearnSteer dashboard (dashboard/, the Next.js UI carried over
 * from the old CMS). Every route except login/forgot-password goes through
 * cmsAuth (see routes/cms.ts), which sets ctx.state.cms.
 */

const ROLES: CmsRole[] = ['Super Administrator', 'Content Approver', 'Content Creator'];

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
  return {
    id: u.id,
    email: u.email,
    fullName: [u.firstname, u.lastname].filter(Boolean).join(' ') || null,
    name: s.name,
    role: s.role,
    avatar: s.avatar,
    permissions: s.permissions,
    status: u.isActive ? 'Active' : 'Inactive',
    department: profile?.department || 'General Academic',
    contentCount: 0,
    lastActive: u.updatedAt
      ? new Date(u.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : '—',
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
    ctx.body = {
      success: true,
      token: signSession(user.id),
      maxAge: SESSION_MAX_AGE_SECONDS,
      user: toSession(full!, profile),
    };
  },

  async me(ctx: Ctx) {
    ctx.body = { success: true, data: session(ctx) };
  },

  async forgotPassword(ctx: Ctx) {
    // Uses Strapi's own reset flow: emails a link to /admin/auth/reset-password.
    const email = String(ctx.request.body?.email ?? '').trim().toLowerCase();
    const known = email ? await strapi.db.query('admin::user').findOne({ where: { email, isActive: true }, populate: ['roles'] }) : null;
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
      const users = (await strapi.db.query('admin::user').findMany({
        orderBy: { createdAt: 'desc' },
        populate: ['roles'],
      })) as AdminUserRow[];
      const profiles = await getProfiles(strapi, users.map((u) => u.id));
      return users.map((u) => mapUser(u, profiles.get(u.id)));
    });
  },

  async createUser(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to perform this action.');
    const input = ctx.request.body || {};
    const role: CmsRole = ROLES.includes(input.role) ? input.role : 'Content Creator';
    if (role === 'Super Administrator' && !canCreateAdmins(s)) {
      ctx.body = { success: false, error: 'You do not have permission to create Super Administrator accounts.' };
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
      const existing = (await strapi.db.query('admin::user').findOne({ where: { email } })) as AdminUserRow | null;
      let userId: number;
      if (existing) {
        if (existing.isActive) {
          ctx.body = { success: false, error: `A user with email "${email}" already exists.` };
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
        permissions: role === 'Super Administrator' ? cleanPermissions(input.permissions) : role === 'Content Approver' ? ['approve_contents'] : [],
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
    if (!canManageUsers(session(ctx))) return ctx.forbidden('You do not have permission to perform this action.');
    await run(ctx, async () => {
      const user = await loadAdminUser(strapi, Number(ctx.params.id));
      if (!user) throw new errors.NotFoundError('User not found');
      const tempPassword = generateTempPassword();
      await setPassword(strapi, user.id, tempPassword);
      const role = roleOf(user);
      const mail = await sendLoggedEmail(strapi, {
        to: user.email,
        recipientRole: role,
        subject: `LearnSteer CMS — Your Login Credentials (${role})`,
        eventType: 'New Account Created',
        html: welcomeEmail({ name: displayName(user), email: user.email, role, tempPassword }),
        metadata: { resentBy: session(ctx).name },
      });
      if (!mail.success) throw new errors.ApplicationError(mail.error || 'Failed to send email via SMTP');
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
      await strapi.service('admin::user').updateById(id, { isActive: !user.isActive });
    });
  },

  async changeUserRole(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to perform this action.');
    await run(ctx, async () => {
      const role = ctx.request.body?.role as CmsRole;
      if (!ROLES.includes(role)) throw new errors.ValidationError('Invalid role');
      if (role === 'Super Administrator' && !canCreateAdmins(s)) {
        throw new errors.ValidationError('You do not have permission to assign the Super Administrator role.');
      }
      const id = Number(ctx.params.id);
      await strapi.service('admin::user').updateById(id, { roles: [await roleIdFor(strapi, role)] });
      const profile = (await getProfiles(strapi, [id])).get(id);
      if (!profile || role !== 'Super Administrator') {
        await upsertProfile(strapi, id, { permissions: role === 'Content Approver' ? ['approve_contents'] : role === 'Super Administrator' ? [...ALL_PERMISSIONS] : [] });
      }
    });
  },

  async deleteUser(ctx: Ctx) {
    const s = session(ctx);
    if (!canManageUsers(s)) return ctx.forbidden('You do not have permission to perform this action.');
    await run(ctx, async () => {
      const id = Number(ctx.params.id);
      if (id === s.userId) throw new errors.ValidationError('You cannot delete your own account.');
      await strapi.service('admin::user').deleteById(id);
      await strapi.db.query('api::staff-profile.staff-profile').deleteMany({ where: { adminUserId: id } });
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
    await run(ctx, () => curriculum.getQuizzes(strapi));
  },
  async createSubject(ctx: Ctx) {
    await run(ctx, () => curriculum.createSubject(strapi, session(ctx), ctx.request.body || {}));
  },
  async createUnit(ctx: Ctx) {
    await run(ctx, () => curriculum.createUnit(strapi, session(ctx), ctx.request.body || {}));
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
  async createQuiz(ctx: Ctx) {
    await run(ctx, () => curriculum.createQuiz(strapi, session(ctx), ctx.request.body || {}));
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
      for (const f of list) {
        const type = f.mimetype || f.type || '';
        if (!/^image\//.test(type) || /svg/.test(type)) throw new errors.ValidationError('Only image uploads are allowed here.');
        if ((f.size || 0) > 8 * 1024 * 1024) throw new errors.ValidationError('Images must be 8 MB or smaller.');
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
});
