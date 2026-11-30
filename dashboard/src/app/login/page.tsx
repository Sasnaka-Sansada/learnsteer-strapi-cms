import * as React from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { MaintenanceBanner } from "@/components/maintenance-banner";
import { getSession } from "@/lib/auth";
import { getMaintenanceBannerAction } from "@/actions/maintenance";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const [session, maintenance] = await Promise.all([
    getSession(),
    getMaintenanceBannerAction(),
  ]);

  const isLocked = maintenance.enabled && maintenance.blockAccess;

  const isPrivileged = session?.role === "Super Administrator" || session?.role === "Developer";

  if (session && (!isLocked || isPrivileged)) {
    redirect("/dashboard");
  }

  const preservedSession = session
    ? { name: session.name, email: session.email, role: session.role }
    : null;

  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <MaintenanceBanner
        initialData={maintenance}
        currentUserRole={session?.role ?? null}
      />
      <div className="flex flex-1 flex-col items-center justify-center p-6 md:p-10">
        <div className="flex w-full max-w-md flex-col gap-6">
          <React.Suspense
            fallback={
              <div className="h-96 w-full rounded-2xl bg-card border border-border/80 animate-pulse" />
            }
          >
            <LoginForm
              initialMaintenance={maintenance}
              preservedSession={preservedSession}
            />
          </React.Suspense>
        </div>
      </div>
    </div>
  );
}
