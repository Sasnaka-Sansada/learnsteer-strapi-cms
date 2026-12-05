"use server";

import { getCurriculumHierarchyAction } from "@/actions/curriculum";
import { getContentItemsAction } from "@/actions/content";
import { getUsersAction } from "@/actions/users";

/**
 * Single round-trip for the main dashboard. Client-invoked Server Actions run
 * one after another, so calling 3 actions from the browser = 3 chained
 * round-trips. Here the 3 Strapi calls run in parallel on the server instead.
 */
export async function getDashboardBootstrapAction() {
  const [hierarchy, content, users] = await Promise.all([
    getCurriculumHierarchyAction(),
    getContentItemsAction(),
    getUsersAction(),
  ]);
  return { hierarchy, content, users };
}
