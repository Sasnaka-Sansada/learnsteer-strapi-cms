"use client";

import * as React from "react";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useAuthStore } from "@/features/authentication/store";
import { ShieldCheckIcon } from "lucide-react";
import { CreatePopoverButton } from "@/components/curriculum/create-popover-button";
import { InviteUserDialog } from "@/components/users/invite-user-dialog";
import { DbTargetSwitcher } from "@/components/db-target-switcher";
import { MaintenanceControl } from "@/components/maintenance-banner";
import { ThemeToggle } from "@/components/theme-toggle";

export function SiteHeader() {
  const pathname = usePathname();
  const { currentUser } = useAuthStore();

  const getPageInfo = () => {
    switch (pathname) {
      case "/dashboard/content":
        return { parent: null, title: "Content Management" };
      case "/dashboard/content/create":
        return {
          parent: { href: "/dashboard/content", label: "Content Management" },
          title: "Create Resource",
        };
      case "/dashboard/approval":
        return { parent: null, title: "Approvals" };
      case "/dashboard/users":
        return { parent: null, title: "User Management" };
      case "/dashboard/account":
        return { parent: null, title: "Account Settings" };
      case "/dashboard/emails":
        return { parent: null, title: "Emails" };
      case "/dashboard/quizzes":
        return { parent: null, title: "Quizzes" };
      default:
        return { parent: null, title: "Dashboard" };
    }
  };

  const pageInfo = getPageInfo();

  return (
    <header className="sticky top-0 z-30 flex h-(--header-height) shrink-0 items-center justify-between gap-2 border-b bg-background/95 backdrop-blur-xs px-4 lg:px-6 transition-[width,height] ease-linear">
      <div className="flex items-center gap-3">
        <SidebarTrigger className="-ml-1" />
        <Separator
          orientation="vertical"
          className="h-4 data-vertical:self-auto"
        />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard" className="font-medium text-muted-foreground hover:text-foreground">
                Learn-Steer 2.0
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            {pageInfo.parent && (
              <>
                <BreadcrumbItem>
                  <BreadcrumbLink href={pageInfo.parent.href}>
                    {pageInfo.parent.label}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
              </>
            )}
            <BreadcrumbItem>
              <BreadcrumbPage className="font-semibold">{pageInfo.title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="flex items-center gap-2.5">
        <ThemeToggle />
        <MaintenanceControl />
        <div data-tour="header-db-switcher">
          <DbTargetSwitcher />
        </div>
        <div data-tour="header-create">
          {pathname === "/dashboard/users" ? (
            <InviteUserDialog currentUser={currentUser} />
          ) : (
            <CreatePopoverButton size="lg" />
          )}
        </div>
      </div>
    </header>
  );
}
