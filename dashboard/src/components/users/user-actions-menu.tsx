"use client";

import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  EllipsisVerticalIcon,
  CheckCircle2Icon,
  XCircleIcon,
  KeyRoundIcon,
  Trash2Icon,
  MailIcon,
  SparklesIcon,
  UserCheckIcon,
} from "lucide-react";
import { UserRole } from "@/types";
import {
  approveUserAction,
  setUserSimulationAction,
  toggleUserStatusAction,
  changeUserRoleAction,
  deleteUserAction,
  resendWelcomeEmailAction,
} from "@/actions/users";

interface UserActionsMenuProps {
  userId: string;
  userName: string;
  userEmail?: string;
  userStatus: "Active" | "Inactive" | "Pending";
  userRole: UserRole;
  simulationCompleted?: boolean;
  actorRole: UserRole;
  currentUserId?: string;
  actorPermissions?: string[];
}

export function UserActionsMenu({
  userId,
  userName,
  userEmail,
  userStatus,
  userRole,
  simulationCompleted,
  actorRole,
  currentUserId,
  actorPermissions,
}: UserActionsMenuProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const isSelf = Boolean(currentUserId && String(userId) === String(currentUserId));
  const isActorSuperAdmin = actorRole === "Super Administrator";
  const isActorDeveloper = actorRole === "Developer";
  const hasAdminCreationPerm = Boolean(actorPermissions?.includes("admin_account_creation"));
  const canManageTarget =
    !isSelf &&
    (isActorSuperAdmin ||
      ((actorRole === "Administrator" || isActorDeveloper) &&
        (userRole === "Content Creator" || userRole === "Content Approver")));

  if (isSelf) {
    return (
      <span className="text-[11px] text-muted-foreground">You</span>
    );
  }

  if (!canManageTarget) {
    return (
      <span className="text-[11px] text-muted-foreground">Protected</span>
    );
  }

  const run = (
    action: () => Promise<{ success: boolean; error?: string }>,
    successMsg: string
  ) => {
    startTransition(async () => {
      const res = await action();
      if (res.success) {
        toast.success(successMsg);
        router.refresh();
      } else {
        toast.error(res.error || "Action failed.");
      }
    });
  };

  const assignableRoles: UserRole[] = isActorSuperAdmin
    ? hasAdminCreationPerm
      ? ["Content Creator", "Content Approver", "Administrator", "Developer", "Super Administrator"]
      : ["Content Creator", "Content Approver"]
    : isActorDeveloper && hasAdminCreationPerm
      ? ["Content Creator", "Content Approver", "Administrator", "Developer"]
      : ["Content Creator", "Content Approver"];

  const otherRoles = assignableRoles.filter((r) => r !== userRole);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-8 p-0 text-muted-foreground"
            disabled={isPending}
          >
            <EllipsisVerticalIcon className="size-4" />
          </Button>
        }
      />

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs">Manage {userName}</DropdownMenuLabel>
        <DropdownMenuSeparator />

        {userStatus === "Pending" && (
          <DropdownMenuItem
            onClick={() =>
              run(
                () => approveUserAction(userId),
                `${userName}'s account has been approved and activated!`
              )
            }
            disabled={isPending}
          >
            <UserCheckIcon className="size-3.5 mr-2 text-emerald-600" />
            Approve &amp; Activate Signup
          </DropdownMenuItem>
        )}

        {userStatus !== "Pending" && (
          <DropdownMenuItem
            onClick={() =>
              run(
                () => toggleUserStatusAction(userId),
                `${userName} is now ${userStatus === "Active" ? "Inactive" : "Active"}`
              )
            }
            disabled={isPending}
          >
            {userStatus === "Active" ? (
              <>
                <XCircleIcon className="size-3.5 mr-2 text-rose-500" />
                Deactivate Account
              </>
            ) : (
              <>
                <CheckCircle2Icon className="size-3.5 mr-2 text-emerald-500" />
                Activate Account
              </>
            )}
          </DropdownMenuItem>
        )}

        {/* Simulation Demo Toggle */}
        <DropdownMenuItem
          onClick={() =>
            run(
              () => setUserSimulationAction(userId, Boolean(simulationCompleted)),
              simulationCompleted
                ? `Simulation demo re-enabled for ${userName} on next login`
                : `Simulation marked completed for ${userName}`
            )
          }
          disabled={isPending}
        >
          <SparklesIcon className="size-3.5 mr-2 text-amber-500" />
          {simulationCompleted ? "Enable Simulation Again" : "Mark Simulation Done"}
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        {otherRoles.map((r) => (
          <DropdownMenuItem
            key={r}
            onClick={() =>
              run(() => changeUserRoleAction(userId, r), `${userName} is now ${r}`)
            }
            disabled={isPending}
          >
            <KeyRoundIcon className="size-3.5 mr-2" />
            Set as {r}
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={() =>
            run(
              () => resendWelcomeEmailAction(userId),
              `Welcome email sent to ${userEmail || userName}!`
            )
          }
          disabled={isPending}
        >
          <MailIcon className="size-3.5 mr-2 text-indigo-500" />
          Resend Welcome Email
        </DropdownMenuItem>

        {(actorRole === "Super Administrator" || actorRole === "Administrator" || actorRole === "Developer") && (
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              if (!window.confirm(`Permanently delete user profile "${userName}" (${userEmail || userId})? This cannot be undone.`)) {
                return;
              }
              run(() => deleteUserAction(userId), `${userName} has been deleted`);
            }}
            disabled={isPending}
          >
            <Trash2Icon className="size-3.5 mr-2" />
            Delete User Profile
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
