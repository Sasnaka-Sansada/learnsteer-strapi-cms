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
} from "lucide-react";
import { UserRole } from "@/types";
import {
  toggleUserStatusAction,
  changeUserRoleAction,
  deleteUserAction,
  resendWelcomeEmailAction,
} from "@/actions/users";

interface UserActionsMenuProps {
  userId: string;
  userName: string;
  userEmail?: string;
  userStatus: "Active" | "Inactive";
  userRole: UserRole;
}

export function UserActionsMenu({
  userId,
  userName,
  userEmail,
  userStatus,
  userRole,
}: UserActionsMenuProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const run = (action: () => Promise<{ success: boolean; error?: string }>, successMsg: string) => {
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

  const nextRole: UserRole =
    userRole === "Content Approver"
      ? "Super Administrator"
      : userRole === "Super Administrator"
      ? "Content Creator"
      : "Content Approver";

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

      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-xs">
          Manage {userName}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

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

        <DropdownMenuItem
          onClick={() =>
            run(
              () => changeUserRoleAction(userId, nextRole),
              `${userName} is now ${nextRole}`
            )
          }
          disabled={isPending}
        >
          <KeyRoundIcon className="size-3.5 mr-2" />
          Set as {nextRole}
        </DropdownMenuItem>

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

        <DropdownMenuSeparator />

        <DropdownMenuItem
          variant="destructive"
          onClick={() =>
            run(
              () => deleteUserAction(userId),
              `${userName} has been removed`
            )
          }
          disabled={isPending}
        >
          <Trash2Icon className="size-3.5 mr-2" />
          Remove User
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
