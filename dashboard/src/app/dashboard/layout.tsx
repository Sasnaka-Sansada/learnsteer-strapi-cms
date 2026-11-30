import * as React from "react";
import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { MaintenanceBanner } from "@/components/maintenance-banner";
import { SimulationDemo } from "@/components/simulation-demo";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { getSession } from "@/lib/auth";
import { getMaintenanceBannerAction } from "@/actions/maintenance";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, maintenance] = await Promise.all([
    getSession(),
    getMaintenanceBannerAction(),
  ]);

  if (!session) {
    redirect("/login");
  }

  if (
    maintenance.enabled &&
    maintenance.blockAccess &&
    session.role !== "Super Administrator" &&
    session.role !== "Developer"
  ) {
    // Keep the user's session intact — just redirect to /login until lockdown ends.
    redirect("/login?maintenance=locked");
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 14)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset className="min-w-0">
        <SiteHeader />
        <MaintenanceBanner initialData={maintenance} currentUserRole={session.role} />
        <SimulationDemo />
        <div className="min-w-0">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
