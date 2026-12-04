"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupContent,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboardIcon,
  BookOpenIcon,
  SparklesIcon,
  CheckSquareIcon,
  ClipboardListIcon,
  UsersIcon,
  LogOutIcon,
  ChevronRightIcon,
  KeyRoundIcon,
} from "lucide-react";
import { useAuthStore } from "@/features/authentication/store";
import { useContentStore } from "@/features/content/store";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, logout } = useAuthStore();
  const { contents } = useContentStore();

  const pendingApprovalsCount = contents.filter(
    (c) => c.status === "Pending Review"
  ).length;

  const isSuperAdmin = currentUser?.role === "Super Administrator";
  const isAdmin = currentUser?.role === "Administrator" || currentUser?.role === "Developer";
  const canManageUsers =
    isAdmin || (isSuperAdmin && currentUser?.permissions?.includes("accounts_management"));
  const canApprove =
    currentUser?.role === "Content Approver" ||
    isAdmin ||
    (isSuperAdmin && currentUser?.permissions?.includes("approve_contents"));

  const allNavItems = [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: <LayoutDashboardIcon className="size-4" />,
      active: pathname === "/dashboard" || pathname === "/",
    },
    {
      title: "Curriculums",
      url: "/dashboard/content",
      icon: <BookOpenIcon className="size-4" />,
      active: pathname === "/dashboard/content" || pathname === "/dashboard/content/create" || pathname.startsWith("/dashboard/content/lessons"),
      badge: contents.length,
    },
    {
      title: "Quizzes",
      url: "/dashboard/quizzes",
      icon: <ClipboardListIcon className="size-4" />,
      active: pathname.startsWith("/dashboard/quizzes"),
    },
    ...(canApprove
      ? [
          {
            title: "Approvals",
            url: "/dashboard/approval",
            icon: <CheckSquareIcon className="size-4" />,
            active: pathname === "/dashboard/approval",
            badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
            badgeVariant: "destructive" as const,
          },
        ]
      : []),
    ...(canManageUsers
      ? [
          {
            title: "User Management",
            url: "/dashboard/users",
            icon: <UsersIcon className="size-4" />,
            active: pathname === "/dashboard/users",
          },
          {
            title: "Simulations",
            url: "/dashboard/simulations",
            icon: <SparklesIcon className="size-4" />,
            active: pathname === "/dashboard/simulations",
          },
        ]
      : []),
  ];

  const mainNavItems = allNavItems;

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5 h-auto hover:bg-primary/10 transition-colors"
              render={<Link href="/dashboard" />}
            >
              <div className="flex w-full items-center rounded-lg bg-white px-2 py-1 border border-border/40">
                <img
                  src="/learnsteer-logo.png"
                  alt="Learn-Steer 2.0 by Sasnaka Sansada"
                  className="h-9 w-auto object-contain"
                />
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {/* Quick Create Action - Popover with Course, Module, Unit, Lesson, Exam */}
        {/* <SidebarGroup>
          <SidebarGroupContent className="px-2">
            <CreatePopoverButton
              className="w-full justify-between"
              size="sm"
            />
          </SidebarGroupContent>
        </SidebarGroup> */}

        {/* Main Navigation */}
        <SidebarGroup className="mt-7" data-tour="sidebar">
          {/* <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
            Core CMS Modules
          </SidebarGroupLabel> */}
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map((item) => (
                <SidebarMenuItem
                  key={item.title}
                  data-tour={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <SidebarMenuButton
                    render={<Link href={item.url} />}
                    isActive={item.active}
                    tooltip={item.title}
                    className="justify-between"
                  >
                    <div className="flex items-center gap-2">
                      {item.icon}
                      <span>{item.title}</span>
                    </div>
                    {item.badge !== undefined && (
                      <Badge
                        variant={item.badgeVariant || "secondary"}
                        className="text-[10px] px-1.5 py-0 h-4 min-w-4 flex items-center justify-center font-bold"
                      >
                        {item.badge}
                      </Badge>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="hover:bg-muted data-open:bg-muted"
                  >
                    <Avatar className="size-8 rounded-lg bg-primary/10 text-primary">
                      <AvatarImage src={currentUser?.avatar ? (currentUser.avatar.startsWith("http") ? currentUser.avatar : `https://utfs.io/f/${currentUser.avatar}`) : undefined} alt={currentUser?.name || "User"} />
                      <AvatarFallback className="rounded-lg font-bold">
                        {(currentUser?.name || "U")
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-xs leading-tight">
                      <span className="truncate font-semibold">{currentUser?.name || "User"}</span>
                      <span className="truncate text-[10px] text-muted-foreground">
                        {currentUser?.role === "Super Administrator" && currentUser.permissions && currentUser.permissions.length < 4 ? "Admin" : (currentUser?.role || "Member")}
                      </span>
                    </div>
                    <ChevronRightIcon className="ml-auto size-4" />
                  </SidebarMenuButton>
                }
              />

              <DropdownMenuContent
                className="w-56"
                side="top"
                align="start"
                sideOffset={6}
              >
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-2 py-1.5 text-left text-xs">
                    <Avatar className="size-7">
                      <AvatarImage
                        src={currentUser?.avatar ? (currentUser.avatar.startsWith("http") ? currentUser.avatar : `https://utfs.io/f/${currentUser.avatar}`) : undefined}
                        alt={currentUser?.name || "Admin"}
                      />
                      <AvatarFallback className="rounded-lg">
                        {(currentUser?.name || "AD").slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-xs leading-tight">
                      <span className="truncate font-semibold">
                        {currentUser?.name || "Administrator"}
                      </span>
                      <span className="truncate text-[10px] text-muted-foreground">
                        {currentUser?.email || "admin@learnsteer.edu"}
                      </span>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                <DropdownMenuItem
                  render={<Link href="/dashboard/account" />}
                  className="cursor-pointer"
                >
                  <UsersIcon className="size-3.5 mr-2" />
                  <span>Account settings</span>
                </DropdownMenuItem>
                
                <DropdownMenuItem
                  onClick={async () => {
                    await logout();
                    toast.info("Logged out of LearnSteer CMS");
                    router.push("/login");
                    router.refresh();
                  }}
                  className="text-destructive focus:text-destructive cursor-pointer"
                >
                  <LogOutIcon className="size-3.5 mr-2" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
