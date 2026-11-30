import type { AdminPermission, UserRole } from "@/types";

// Server-side mirror of the RBAC helpers in features/authentication/store.ts.
// The client helpers only hide UI; these are what actually enforce access.

export interface PermissionSubject {
  role: UserRole;
  permissions: AdminPermission[];
}

export type PermissionCheck = (s: PermissionSubject) => boolean;

export const canManageUsers: PermissionCheck = (s) =>
  s.role === "Administrator" ||
  s.role === "Developer" ||
  (s.role === "Super Administrator" && s.permissions.includes("accounts_management"));

export const canCreateAdmins: PermissionCheck = (s) =>
  s.role === "Super Administrator" && s.permissions.includes("admin_account_creation");

export const canDirectlyEdit: PermissionCheck = (s) =>
  s.role === "Super Administrator" ||
  s.role === "Administrator" ||
  s.role === "Developer" ||
  s.role === "Content Creator" ||
  s.role === "Content Approver";

export const canApproveContent: PermissionCheck = (s) =>
  s.role === "Content Approver" ||
  s.role === "Administrator" ||
  s.role === "Developer" ||
  (s.role === "Super Administrator" && s.permissions.includes("approve_contents"));
