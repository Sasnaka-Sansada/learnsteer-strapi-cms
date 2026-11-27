"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DatabaseIcon, AlertTriangleIcon, ShieldAlertIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuthStore } from "@/features/authentication/store";
import {
  getDbProjectionStateAction,
  setDbProjectionTargetAction,
  type DbProjectionState,
} from "@/actions/db-target";

export function DbTargetSwitcher() {
  const router = useRouter();
  const { currentUser } = useAuthStore();
  const isSuperAdmin = currentUser?.role === "Super Administrator";

  const [state, setState] = React.useState<DbProjectionState | null>(null);
  const [open, setOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const [switching, setSwitching] = React.useState(false);

  React.useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    getDbProjectionStateAction().then((res) => {
      if (active && res.allowed) setState(res);
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin]);

  if (!isSuperAdmin || !state?.allowed) return null;

  const isProd = state.target === "prod";
  const nextTarget = isProd ? "staging" : "prod";
  const expectedWord = nextTarget === "prod" ? "PRODUCTION" : "STAGING";
  const canConfirm = confirmText.trim().toUpperCase() === expectedWord;

  const handleSwitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm || switching) return;
    setSwitching(true);
    const res = await setDbProjectionTargetAction(nextTarget, confirmText);
    setSwitching(false);

    if (!res.success) {
      toast.error(res.error || "Failed to switch database");
      return;
    }

    setOpen(false);
    setConfirmText("");
    toast.success(
      nextTarget === "prod"
        ? "Switched to Production (Azure DB)"
        : "Switched to Staging (Neon DB)"
    );

    if (res.requiresRelogin) {
      router.push("/login");
    } else {
      window.location.reload();
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setConfirmText("");
          setOpen(true);
        }}
        title="Super Admin: Switch projected Strapi CMS database"
        className={`h-8 text-xs font-semibold gap-1.5 ${
          isProd
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
            : "border-amber-500/50 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 dark:text-amber-300"
        }`}
      >
        <DatabaseIcon className="size-3.5" />
        <span className="hidden sm:inline">
          {isProd ? "DB: Production (Azure)" : "DB: Staging (Neon)"}
        </span>
        <span className="sm:hidden">{isProd ? "PROD" : "STAGING"}</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlertIcon className="size-5 text-amber-600" />
              Switch Projected CMS Database
            </DialogTitle>
            <DialogDescription className="text-xs">
              Super Administrator control. Changes which Strapi CMS database this dashboard reads and writes to.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Runtime</span>
              <span className="font-semibold uppercase">{state.runtime}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Current Database</span>
              <span className={`font-semibold ${isProd ? "text-emerald-600" : "text-amber-600"}`}>
                {isProd ? "Production (Azure DB)" : "Staging (Neon DB)"}
              </span>
            </div>
          </div>

          {!state.canSwitch ? (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex gap-2">
              <AlertTriangleIcon className="size-4 shrink-0 mt-0.5" />
              <div>
                {state.runtime === "local"
                  ? "Local development is locked to the Staging (Neon) database only for safety."
                  : "Staging backend (STRAPI_STAGING_URL) is not configured on this Azure app yet."}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSwitch} className="space-y-4">
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex gap-2">
                <AlertTriangleIcon className="size-4 shrink-0 mt-0.5" />
                <div>
                  You are about to switch to{" "}
                  <strong>
                    {nextTarget === "prod" ? "Production (Azure DB)" : "Staging (Neon DB)"}
                  </strong>
                  . All edits and publishes will target that database.
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">
                  Type <code className="px-1 py-0.5 rounded bg-muted">{expectedWord}</code> to confirm
                </Label>
                <Input
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={expectedWord}
                  autoComplete="off"
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  variant={nextTarget === "prod" ? "default" : "destructive"}
                  disabled={!canConfirm || switching}
                  className="gap-1.5"
                >
                  {switching && <Loader2Icon className="size-3.5 animate-spin" />}
                  Switch to {nextTarget === "prod" ? "Production" : "Staging"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
