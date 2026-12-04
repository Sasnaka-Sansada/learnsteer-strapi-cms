"use server";

import { AuthSession, clearSessionCookie, getSession, setSessionCookie } from "@/lib/auth";
import { cmsFetch } from "@/lib/strapi";

export type { AuthSession } from "@/lib/auth";

/**
 * Server Action: Sign in with a Strapi admin account (email + password).
 * Strapi checks the credentials and issues the 7-day session token.
 */
export async function loginAction(formData: {
  email: string;
  password: string;
}): Promise<{ success: boolean; error?: string; user?: AuthSession }> {
  const email = (formData.email ?? "").trim().toLowerCase();
  const password = formData.password ?? "";
  if (!email || !password) {
    return { success: false, error: "Email and password are required." };
  }

  const r = await cmsFetch<never>("/auth/login", { method: "POST", body: { email, password }, auth: false });
  if (!r.success || typeof r.token !== "string") {
    return { success: false, error: r.error || "Invalid email or password." };
  }
  await setSessionCookie(r.token);
  return { success: true, user: r.user as AuthSession };
}

/**
 * Server Action: Email a password-reset link (Strapi's reset flow).
 */
export async function forgotPasswordAction(email: string): Promise<{ success: boolean; error?: string }> {
  const r = await cmsFetch("/auth/forgot-password", {
    method: "POST",
    body: { email: (email ?? "").trim().toLowerCase() },
    auth: false,
  });
  return { success: r.success, error: r.error };
}

/**
 * Server Action: Get currently authenticated user
 */
export async function getAuthSessionAction(): Promise<AuthSession | null> {
  try {
    return await getSession();
  } catch (error) {
    console.error("Session lookup error:", error);
    return null;
  }
}

/**
 * Server Action: Log out user and clear session cookie
 */
export async function logoutAction() {
  await clearSessionCookie();
  return { success: true };
}

/**
 * Server Action: Self-signup for new CMS users (requires Admin approval before login).
 */
export async function signupAction(formData: {
  name: string;
  email: string;
  password: string;
  department?: string;
  requestedRole: "Content Creator" | "Content Approver";
}): Promise<{ success: boolean; message?: string; error?: string }> {
  const r = await cmsFetch<never>("/auth/signup", {
    method: "POST",
    body: {
      name: (formData.name ?? "").trim(),
      email: (formData.email ?? "").trim().toLowerCase(),
      password: formData.password ?? "",
      department: (formData.department ?? "").trim(),
      requestedRole: formData.requestedRole,
    },
    auth: false,
  });
  return {
    success: r.success,
    message: typeof r.message === "string" ? r.message : undefined,
    error: r.error,
  };
}

/**
 * Server Action: Mark the interactive CMS simulation demo as completed for the current version.
 */
export async function completeSimulationAction(payload?: {
  simulationVersion?: string;
  durationSeconds?: number;
  completedSteps?: number;
  totalSteps?: number;
}): Promise<{ success: boolean; error?: string }> {
  const r = await cmsFetch("/auth/complete-simulation", {
    method: "POST",
    body: payload || {},
  });
  return r.success ? { success: true } : { success: false, error: r.error };
}

/**
 * Server Action: Update current user avatar
 */
export async function updateUserAvatarAction(avatarUrl: string): Promise<{ success: boolean; error?: string }> {
  const r = await cmsFetch("/auth/avatar", { method: "PUT", body: { avatarUrl } });
  return r.success ? { success: true } : { success: false, error: r.error || "Failed to update avatar" };
}
