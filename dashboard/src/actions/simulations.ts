"use server";

import { revalidatePath } from "next/cache";
import { cmsFetch } from "@/lib/strapi";

export interface SimulationLogItem {
  id: number;
  adminUserId: number;
  userName: string;
  userEmail: string;
  userRole: string;
  simulationVersion: string;
  eventType: "completed" | "re_enabled" | "marked_done" | "reset_all";
  durationSeconds: number | null;
  completedSteps: number | null;
  totalSteps: number | null;
  triggeredBy: string | null;
  createdAt: string | null;
}

export interface SimulationLogsResponse {
  currentVersion: string;
  stats: {
    activeUsers: number;
    completedCurrent: number;
    pendingCurrent: number;
    totalCompletions: number;
  };
  logs: SimulationLogItem[];
}

export async function getSimulationLogsAction(): Promise<{
  success: boolean;
  data?: SimulationLogsResponse;
  error?: string;
}> {
  const r = await cmsFetch<SimulationLogsResponse>("/simulations/logs");
  return r.success && r.data
    ? { success: true, data: r.data }
    : { success: false, error: r.error || "Failed to load simulation logs." };
}

export async function resetAllSimulationsAction(): Promise<{
  success: boolean;
  data?: { resetCount: number; currentVersion: string };
  error?: string;
}> {
  const r = await cmsFetch<{ resetCount: number; currentVersion: string }>(
    "/simulations/reset-all",
    { method: "POST" }
  );
  if (r.success) {
    try {
      revalidatePath("/dashboard/simulations");
      revalidatePath("/dashboard/users");
    } catch {
      // ignore outside request
    }
  }
  return r.success
    ? { success: true, data: r.data }
    : { success: false, error: r.error || "Failed to reset simulations." };
}
