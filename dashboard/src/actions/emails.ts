"use server";

import { EmailLog } from "@/types";
import { cmsFetch } from "@/lib/strapi";

/**
 * Server Action: Email log (every email Strapi has sent or tried to send)
 */
export async function getEmailLogsAction(): Promise<{ success: boolean; data: EmailLog[]; error?: string }> {
  const r = await cmsFetch<EmailLog[]>("/emails");
  return { success: r.success, data: r.data || [], error: r.error };
}

/**
 * Server Action: Clear the email log (Super Administrator only)
 */
export async function clearEmailLogsAction(): Promise<{ success: boolean; error?: string }> {
  const r = await cmsFetch("/emails", { method: "DELETE" });
  return { success: r.success, error: r.error };
}
