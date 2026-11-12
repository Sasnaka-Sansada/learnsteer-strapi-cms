import type { Core } from '@strapi/strapi';

export type EmailEventType =
  | 'New Account Created'
  | 'Password Reset Request'
  | 'Content Submitted for Review'
  | 'Content Approved'
  | 'Content Revision Requested'
  | 'Content Published'
  | 'Role Update';

/**
 * Sends an email through Strapi's email plugin (nodemailer / SMTP, see
 * config/plugins.ts) and records it in the Email Log, success or not.
 * Never throws: an email failure must not undo the action that triggered it.
 */
export async function sendLoggedEmail(
  strapi: Core.Strapi,
  input: {
    to: string;
    subject: string;
    html: string;
    eventType: EmailEventType;
    recipientRole?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<{ success: boolean; error?: string }> {
  let result: { success: boolean; error?: string };
  if (!process.env.SMTP_HOST) {
    result = { success: false, error: 'SMTP not configured (set SMTP_HOST, SMTP_USER, SMTP_PASS)' };
  } else {
    try {
      await strapi.plugin('email').service('email').send({
        to: input.to,
        subject: input.subject,
        html: input.html,
      });
      result = { success: true };
    } catch (err) {
      result = { success: false, error: err instanceof Error ? err.message : String(err) };
      strapi.log.error(`[cms-email] ${input.subject} -> ${input.to} failed: ${result.error}`);
    }
  }

  try {
    await strapi.documents('api::email-log.email-log').create({
      data: {
        recipient: input.to,
        recipientRole: input.recipientRole,
        subject: input.subject,
        eventType: input.eventType,
        status: result.success ? 'Delivered' : 'Failed',
        error: result.error,
        metadata: (input.metadata ?? {}) as any,
      },
    });
  } catch (err) {
    strapi.log.error(`[cms-email] could not write email log: ${err instanceof Error ? err.message : err}`);
  }
  return result;
}
