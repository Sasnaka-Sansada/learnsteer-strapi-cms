import type { Core } from '@strapi/strapi';
import { invalidateUsersCache } from '../src/cms/cache';

const THREE_MONTHS_MS = 90 * 24 * 60 * 60 * 1000;

export default {
  /**
   * Daily job at 02:00 UTC:
   * Automatically converts any active non-Super-Admin user who has been
   * consistently inactive for 3 months (90 days) to Inactive (`isActive: false`).
   */
  deactivateInactiveUsers: {
    task: async ({ strapi }: { strapi: Core.Strapi }) => {
      try {
        const cutoff = new Date(Date.now() - THREE_MONTHS_MS);
        const activeUsers = (await strapi.db.query('admin::user').findMany({
          where: { isActive: true },
          populate: ['roles'],
        })) as Array<{
          id: number;
          email: string;
          isActive: boolean;
          createdAt?: string;
          updatedAt?: string;
          roles?: { code: string }[];
        }>;

        if (activeUsers.length === 0) return;

        const ids = activeUsers.map((u) => u.id);
        const profiles = (await strapi.db.query('api::staff-profile.staff-profile').findMany({
          where: { adminUserId: { $in: ids } },
        })) as Array<{ adminUserId: number; lastActiveAt?: string | null }>;

        const profileMap = new Map(profiles.map((p) => [p.adminUserId, p]));
        let deactivatedCount = 0;

        for (const user of activeUsers) {
          const isSuperAdmin = (user.roles || []).some((r) => r.code === 'strapi-super-admin');
          if (isSuperAdmin) continue;

          const profile = profileMap.get(user.id);
          const lastActivityRaw = profile?.lastActiveAt || user.updatedAt || user.createdAt;
          if (!lastActivityRaw) continue;

          const lastActivityDate = new Date(lastActivityRaw);
          if (Number.isNaN(lastActivityDate.getTime())) continue;

          if (lastActivityDate.getTime() < cutoff.getTime()) {
            await strapi.db.query('admin::user').update({
              where: { id: user.id },
              data: { isActive: false },
            });
            deactivatedCount++;
            strapi.log.info(
              `[Cron:deactivateInactiveUsers] Auto-deactivated ${user.email} (last active: ${lastActivityDate.toISOString()})`
            );
          }
        }

        if (deactivatedCount > 0) {
          await invalidateUsersCache();
          strapi.log.info(
            `[Cron:deactivateInactiveUsers] Completed: ${deactivatedCount} user(s) converted to Inactive.`
          );
        }
      } catch (err) {
        strapi.log.error('[Cron:deactivateInactiveUsers] Failed:', err);
      }
    },
    options: {
      rule: '0 2 * * *',
    },
  },
};
