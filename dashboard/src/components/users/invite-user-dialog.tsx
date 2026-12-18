"use client";

import * as React from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserPlusIcon } from "lucide-react";
import { UserRole, AdminPermission } from "@/types";
import { Checkbox } from "@/components/ui/checkbox";
import { createUserAction } from "@/actions/users";
import { UserFormSchema } from "@/lib/validations";

export function InviteUserDialog({ currentUser }: { currentUser?: any }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [isPending, startTransition] = React.useTransition();

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<UserRole>("Content Creator");
  const [department, setDepartment] = React.useState("");
  const [permissions, setPermissions] = React.useState<AdminPermission[]>([]);
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>(
    {},
  );

  const canCreateAdmin =
    currentUser?.role === "Super Administrator" &&
    currentUser?.permissions?.includes("admin_account_creation");
  const canCreatePrivileged =
    canCreateAdmin ||
    (currentUser?.role === "Developer" &&
      Boolean(currentUser?.permissions?.includes("admin_account_creation")));

  const reset = () => {
    setName("");
    setEmail("");
    setRole("Content Creator");
    setDepartment("");
    setPermissions([]);
    setFormErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});

    const validation = UserFormSchema.safeParse({
      name,
      email,
      role,
      status: "Active",
      department,
      permissions: role === "Super Administrator" ? permissions : [],
    });

    if (!validation.success) {
      const errors: Record<string, string> = {};
      validation.error.issues.forEach((err) => {
        if (err.path[0]) errors[err.path[0].toString()] = err.message;
      });
      setFormErrors(errors);
      toast.error("Please fill in all required fields correctly.");
      return;
    }

    startTransition(async () => {
      try {
        const res = await createUserAction(validation.data);
        if (!res.success) {
          toast.error(res.error || "Failed to invite user. Please try again.");
          return;
        }

        if (res.emailSent) {
          toast.success(
            `${name} has been invited as ${role}. Welcome email delivered successfully!`,
          );
        } else {
          toast.warning(
            `${name} invited, but welcome email could not be sent: ${res.emailError || "SMTP error"}. You can resend from user actions.`,
          );
        }

        setOpen(false);
        reset();
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || "Failed to invite user. Please try again.");
      }
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) reset();
      }}
    >
      <DialogTrigger
        render={<Button className="shadow-xs gap-1.5" size={"lg"} />}
      >
        <UserPlusIcon className="size-4" />
        Invite Member
      </DialogTrigger>

      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Invite New Member</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="invite-name">Full Name *</Label>
            <Input
              id="invite-name"
              placeholder="e.g. Dr. Alan Turing"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
            />
            {formErrors.name && (
              <p className="text-xs text-destructive">{formErrors.name}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-email">Email Address *</Label>
            <Input
              id="invite-email"
              type="email"
              placeholder="alan.turing@learnsteer.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isPending}
            />
            {formErrors.email && (
              <p className="text-xs text-destructive">{formErrors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="invite-role">System Role *</Label>
            <Select
              value={role}
              onValueChange={(val) => {
                if (val) setRole(val as UserRole);
              }}
              disabled={isPending}
            >
              <SelectTrigger id="invite-role" className="w-full">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  value="Super Administrator"
                  disabled={!canCreateAdmin}
                >
                  Super Admin
                  {!canCreateAdmin && (
                    <span className="ml-2 text-[10px] text-muted-foreground">
                      (Requires permission)
                    </span>
                  )}
                </SelectItem>
                <SelectItem
                  value="Administrator"
                  disabled={!canCreatePrivileged}
                >
                  Administrator
                  {!canCreatePrivileged && (
                    <span className="ml-2 text-[10px] text-muted-foreground">
                      (Requires permission)
                    </span>
                  )}
                </SelectItem>
                <SelectItem
                  value="Developer"
                  disabled={!canCreatePrivileged}
                >
                  Developer
                  {!canCreatePrivileged && (
                    <span className="ml-2 text-[10px] text-muted-foreground">
                      (Requires permission)
                    </span>
                  )}
                </SelectItem>
                <SelectItem value="Content Approver">
                  Content Approver
                </SelectItem>
                <SelectItem value="Content Creator">Content Creator</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {role === "Super Administrator" && (
            <div className="space-y-2.5">
              <Label>Admin Priviledges</Label>
              <div className="grid grid-cols-1 gap-2.5">
                {[
                  {
                    id: "accounts_management",
                    label: "Accounts Management",
                  },
                  {
                    id: "admin_account_creation",
                    label: "Admin Account Creation",
                  },
                  {
                    id: "approve_contents",
                    label: "Approve Contents",
                  },
                  {
                    id: "curriculum_levels_creation",
                    label: "Curriculum Levels Creation",
                  },
                ].map((perm) => (
                  <div
                    key={perm.id}
                    className="flex items-center space-x-2"
                  >
                    <Checkbox
                      id={`perm-${perm.id}`}
                      checked={permissions.includes(perm.id as AdminPermission)}
                      onCheckedChange={(checked) => {
                        setPermissions((prev) =>
                          checked
                            ? [...prev, perm.id as AdminPermission]
                            : prev.filter((p) => p !== perm.id),
                        );
                      }}
                      disabled={isPending}
                    />
                    <div className="space-y-1 leading-none">
                      <Label
                        htmlFor={`perm-${perm.id}`}
                        className="text-xs font-normal cursor-pointer"
                      >
                        {perm.label}
                      </Label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="invite-dept">Department</Label>
            <Input
              id="invite-dept"
              placeholder="e.g. Computer Science"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              disabled={isPending}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOpen(false);
                reset();
              }}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Sending invitation…" : "Send Invitation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
