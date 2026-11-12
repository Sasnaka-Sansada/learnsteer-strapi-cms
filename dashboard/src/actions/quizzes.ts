"use server";

import { cmsFetch } from "@/lib/strapi";

/**
 * Server Action: Get all quizzes with questions and options
 */
export async function getQuizzesAction() {
  const r = await cmsFetch<unknown[]>("/quizzes");
  return r.success ? { success: true, data: r.data } : { success: false, error: r.error };
}
