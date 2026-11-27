import type { Core } from '@strapi/strapi';
import { resolveBackendDb, resolveCmsDb, safeDbLabel } from './db-target';
import { registerPdfOnly } from './pdf-only';
import { registerReviewWorkflow } from './review-workflow';
import { syncMaintenanceOnAzureBoot } from './cms/maintenance';
import { closeStudentSync, registerStudentSync, syncEnabled } from './sync/student-sync';

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register({ strapi }: { strapi: Core.Strapi }) {
    registerPdfOnly(strapi);
    registerReviewWorkflow(strapi);
    registerStudentSync(strapi);
  },

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    const cmsDb = resolveCmsDb();
    const backendDb = resolveBackendDb();
    strapi.log.info(
      `[db-target] runtime=${cmsDb.runtime} | learnsteer-strapi-cms=${cmsDb.target} (${safeDbLabel(cmsDb.connectionString, process.env.DATABASE_HOST, process.env.DATABASE_NAME)})`
    );
    strapi.log.info(
      syncEnabled()
        ? `[student-sync] ON | learnsteer-backend=${backendDb.target} (${safeDbLabel(backendDb.connectionString)})`
        : `[student-sync] off (target=${backendDb.target}; set STUDENT_SYNC_ENABLED=true and BACKEND_DB_${backendDb.target.toUpperCase()}_URL to turn it on).`
    );
    if (!process.env.SMTP_HOST) strapi.log.warn('[cms-email] SMTP_HOST not set: invites and notifications will be logged as Failed.');
    await syncMaintenanceOnAzureBoot(strapi);
  },

  async destroy() {
    await closeStudentSync();
  },
};
