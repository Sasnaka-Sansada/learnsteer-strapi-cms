import type { Core } from '@strapi/strapi';
import { registerPdfOnly } from './pdf-only';
import { registerReviewWorkflow } from './review-workflow';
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
  bootstrap({ strapi }: { strapi: Core.Strapi }) {
    strapi.log.info(
      syncEnabled()
        ? '[student-sync] ON: published content is written to the student database.'
        : '[student-sync] off (set STUDENT_SYNC_ENABLED=true and STUDENT_DB_URL to turn it on).'
    );
    if (!process.env.SMTP_HOST) strapi.log.warn('[cms-email] SMTP_HOST not set: invites and notifications will be logged as Failed.');
  },

  async destroy() {
    await closeStudentSync();
  },
};
