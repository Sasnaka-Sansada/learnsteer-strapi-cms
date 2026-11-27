"use server";

import { revalidatePath } from "next/cache";
import { User, UserRole } from "@/types";
import { UserFormInput, ChangePasswordInput } from "@/lib/validations";
import { cmsFetch } from "@/lib/strapi";

/**
 * CMS staff accounts are Strapi admin users (Super Admin / Editor / Author),
 * managed through /api/cms/users. Strapi checks permissions.
 */

function safeRevalidate(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // outside a request (scripts)
  }
}

/**
 * Server Action: Get all users
 */
export async function getUsersAction(): Promise<{
  success: boolean;
  data: User[];
  error?: string;
}> {
  const r = await cmsFetch<User[]>("/users");
  return { success: r.success, data: r.data || [], error: r.error };
}

/**
 * Server Action: Create user and send the welcome email (temporary password)
 */
export async function createUserAction(input: UserFormInput) {
  const r = await cmsFetch<User>("/users", { method: "POST", body: input });
  if (r.success) safeRevalidate("/dashboard/users");
  return {
    success: r.success,
    data: r.data as any,
    emailSent: Boolean(r.emailSent),
    emailError: r.emailError as string | undefined,
    error: r.error,
  };
}

/**
 * Server Action: Resend welcome email with a new temporary password
 */
export async function resendWelcomeEmailAction(userId: string | number) {
  const r = await cmsFetch(`/users/${encodeURIComponent(String(userId))}/resend-welcome`, { method: "POST" });
  return { success: r.success, error: r.error };
}

/**
 * Server Action: Deactivate / reactivate a user
 */
export async function toggleUserStatusAction(userId: string | number) {
  const r = await cmsFetch(`/users/${encodeURIComponent(String(userId))}/toggle-status`, { method: "POST" });
  if (r.success) safeRevalidate("/dashboard/users");
  return { success: r.success, error: r.error };
}

/**
 * Server Action: Change user role
 */
export async function changeUserRoleAction(userId: string | number, newRole: UserRole | string) {
  const r = await cmsFetch(`/users/${encodeURIComponent(String(userId))}/role`, {
    method: "PUT",
    body: { role: newRole },
  });
  if (r.success) safeRevalidate("/dashboard/users");
  return { success: r.success, error: r.error };
}

/**
 * Server Action: Change own password
 */
export async function changePasswordAction(data: ChangePasswordInput) {
  const r = await cmsFetch("/auth/password", {
    method: "PUT",
    body: { currentPassword: data.currentPassword, newPassword: data.newPassword },
  });
  return { success: r.success, error: r.error };
}

/**
 * Server Action: Approve a pending self-signed-up user account
 */
export async function approveUserAction(userId: string | number) {
  const r = await cmsFetch(`/users/${encodeURIComponent(String(userId))}/approve`, { method: "POST" });
  if (r.success) safeRevalidate("/dashboard/users");
  return { success: r.success, error: r.error };
}

/**
 * Server Action: Enable or disable the first-time simulation demo for a user
 */
export async function setUserSimulationAction(userId: string | number, enabled: boolean) {
  const r = await cmsFetch(`/users/${encodeURIComponent(String(userId))}/simulation`, {
    method: "POST",
    body: { enabled },
  });
  if (r.success) safeRevalidate("/dashboard/users");
  return { success: r.success, error: r.error };
}

/**
 * Server Action: Delete user permanently
 */
export async function deleteUserAction(userId: string | number) {
  const r = await cmsFetch(`/users/${encodeURIComponent(String(userId))}`, { method: "DELETE" });
  if (r.success) safeRevalidate("/dashboard/users");
  return { success: r.success, error: r.error };
}
