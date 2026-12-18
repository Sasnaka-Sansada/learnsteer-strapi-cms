import * as React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ShieldCheckIcon, ShieldAlertIcon } from "lucide-react";
import Link from "next/link";
import { getUsersAction } from "@/actions/users";
import { getAuthSessionAction } from "@/actions/auth";
import { UserActionsMenu } from "@/components/users/user-actions-menu";
import { UserSearchFilter } from "@/components/users/user-search-filter";
import type { UserRole } from "@/types";

interface PageProps {
  searchParams: Promise<{
    search?: string;
    role?: string;
  }>;
}

export default async function UserManagementPage({ searchParams }: PageProps) {
  const resolvedParams = await searchParams;
  const searchFilter = resolvedParams.search || "";
  const roleFilter = resolvedParams.role || "All";

  const [sessionRes, usersRes] = await Promise.all([
    getAuthSessionAction(),
    getUsersAction(),
  ]);

  const currentUser = sessionRes;
  const isSuperAdmin = currentUser?.role === "Super Administrator";
  const isAdmin = currentUser?.role === "Administrator" || currentUser?.role === "Developer";
  const hasAccountsManagement =
    isAdmin || (isSuperAdmin && currentUser?.permissions?.includes("accounts_management"));

  let users = usersRes.data ?? [];

  // Filter users server-side based on URL search parameters
  if (roleFilter !== "All") {
    users = users.filter((u) => u.role === roleFilter);
  }
  if (searchFilter) {
    const q = searchFilter.toLowerCase();
    users = users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.department?.toLowerCase().includes(q)
    );
  }

  return (
    <>

        {!hasAccountsManagement ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center max-w-lg mx-auto min-h-[60vh]">
            <div className="size-16 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-4 shadow-xs">
              <ShieldAlertIcon className="size-8" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Access Restricted
            </h2>
            <p className="text-sm text-muted-foreground mt-2 mb-6 leading-relaxed">
              Only users with the <strong>Accounts Management</strong> permission have authorization to
              view, invite, assign roles, or remove users on LearnSteer CMS.
            </p>
            <Link href="/dashboard">
              <Button className="font-semibold shadow-xs">
                Return to Dashboard
              </Button>
            </Link>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-6 p-4 lg:p-6 pb-12">
          

            {/* Table Card */}
            <Card className="border-none ring-0">
              <CardHeader className="pb-3 px-0!">
                {/* Search + filter is a Client Component */}
                <React.Suspense fallback={null}>
                  <UserSearchFilter totalCount={users.length} />
                </React.Suspense>
              </CardHeader>

              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead className="text-xs font-semibold">User</TableHead>
                        <TableHead className="text-xs font-semibold">Role</TableHead>
                        <TableHead className="text-xs font-semibold">Department</TableHead>
                        <TableHead className="text-xs font-semibold">Status</TableHead>
                        <TableHead className="text-xs font-semibold">Simulation</TableHead>
                        <TableHead className="text-xs font-semibold">Last Active</TableHead>
                        <TableHead className="text-xs font-semibold text-right">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={7}
                            className="h-32 text-center text-muted-foreground text-xs"
                          >
                            No users found in database.
                          </TableCell>
                        </TableRow>
                      ) : (
                        users.map((user) => (
                          <TableRow key={user.id}>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <Avatar className="size-8 rounded-lg bg-primary/10 text-primary">
                                  <AvatarImage
                                    src={user.avatar ? (user.avatar.startsWith("http") ? user.avatar : `https://utfs.io/f/${user.avatar}`) : ""}
                                    alt={user.name}
                                  />
                                  <AvatarFallback className="text-xs font-bold">
                                    {user.name
                                      .split(" ")
                                      .map((n) => n[0])
                                      .join("")
                                      .toUpperCase()
                                      .slice(0, 2)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex flex-col">
                                  <span className="font-semibold text-xs text-foreground">
                                    {user.name}
                                  </span>
                                  <span className="text-[11px] text-muted-foreground">
                                    {user.email}
                                  </span>
                                </div>
                              </div>
                            </TableCell>

                            <TableCell>
                              <Badge
                                variant={
                                  user.role === "Super Administrator"
                                    ? "default"
                                    : user.role === "Administrator"
                                    ? "secondary"
                                    : user.role === "Developer"
                                    ? "secondary"
                                    : user.role === "Content Approver"
                                    ? "outline"
                                    : "outline"
                                }
                                className="text-xs font-normal"
                              >
                                {user.role === "Super Administrator" && user.permissions && user.permissions.length < 4 ? "Admin" : user.role}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-xs text-muted-foreground">
                              {user.department || "Faculty"}
                            </TableCell>

                            <TableCell>
                              <Badge
                                variant="outline"
                                className={
                                  user.status === "Active"
                                    ? "border-emerald-500/40 text-emerald-600 bg-emerald-500/10 text-[10px]"
                                    : user.status === "Pending"
                                      ? "border-amber-500/50 text-amber-700 bg-amber-500/15 text-[10px]"
                                      : "border-muted text-muted-foreground text-[10px]"
                                }
                              >
                                {user.status}
                              </Badge>
                            </TableCell>

                            <TableCell>
                              <Badge
                                variant="outline"
                                className={
                                  user.simulationCompleted
                                    ? "border-emerald-500/30 text-emerald-600 bg-emerald-500/5 text-[10px]"
                                    : "border-violet-500/40 text-violet-600 bg-violet-500/10 text-[10px]"
                                }
                              >
                                {user.simulationCompleted ? "Completed" : "Pending"}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-xs text-muted-foreground">
                              {user.lastActive}
                            </TableCell>

                            <TableCell className="text-right">
                              {/* Dropdown menu is a Client Component — calls Server Actions directly */}
                              <UserActionsMenu
                                userId={String(user.id)}
                                userName={user.name}
                                userEmail={user.email}
                                userStatus={user.status}
                                userRole={user.role as UserRole}
                                simulationCompleted={user.simulationCompleted}
                                actorRole={(currentUser?.role || "Content Creator") as UserRole}
                                currentUserId={currentUser?.userId ? String(currentUser.userId) : undefined}
                                actorPermissions={currentUser?.permissions}
                              />
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </>
  );
}
