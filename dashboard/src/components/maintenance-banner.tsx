"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  Loader2Icon,
  LockIcon,
  WrenchIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  getMaintenanceBannerAction,
  setMaintenanceBannerAction,
  type MaintenanceBannerData,
} from "@/actions/maintenance";

export const MAINTENANCE_EVENT = "learnsteer:maintenance-updated";

const PRESET_MESSAGES = [
  {
    label: "Scheduled Maintenance",
    text: "Scheduled maintenance is in progress. Please save your work and avoid major edits until maintenance completes.",
    blockAccess: false,
  },
  {
    label: "Dashboard Lockdown",
    text: "Dashboard access is temporarily paused for maintenance. Your session is safe - please wait until maintenance completes.",
    blockAccess: true,
  },
  {
    label: "Azure Deployment",
    text: "A new Learn-Steer CMS update was just deployed to Azure. Brief maintenance and verification is in progress.",
    blockAccess: false,
  },
];

function dispatchMaintenanceUpdate(data: MaintenanceBannerData) {
  window.dispatchEvent(new CustomEvent<MaintenanceBannerData>(MAINTENANCE_EVENT, { detail: data }));
}

export function MaintenanceBanner({
  initialData,
  currentUserRole,
}: {
  initialData?: MaintenanceBannerData | null;
  currentUserRole?: string | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser } = useAuthStore();
  const effectiveRole = currentUserRole ?? currentUser?.role ?? null;
  const isSuperOrDev = effectiveRole === "Super Administrator" || effectiveRole === "Developer";

  const [data, setData] = React.useState<MaintenanceBannerData | null>(initialData ?? null);
  const [turningOff, setTurningOff] = React.useState(false);

  React.useEffect(() => {
    if (initialData !== undefined) {
      setData(initialData ?? null);
    }
  }, [initialData]);

  React.useEffect(() => {
    let active = true;
    const refresh = () => {
      getMaintenanceBannerAction()
        .then((res) => {
          if (active) setData(res);
        })
        .catch(() => {
          // ignore transient poll failure
        });
    };

    refresh();
    const interval = window.setInterval(refresh, 15_000);
    const onFocus = () => refresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const onCustom = (evt: Event) => {
      const detail = (evt as CustomEvent<MaintenanceBannerData>).detail;
      if (detail && active) setData(detail);
      else refresh();
    };

    window.addEventListener(MAINTENANCE_EVENT, onCustom);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener(MAINTENANCE_EVENT, onCustom);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  React.useEffect(() => {
    if (
      pathname?.startsWith("/dashboard") &&
      data?.enabled &&
      data?.blockAccess &&
      effectiveRole &&
      !isSuperOrDev
    ) {
      router.replace("/login?maintenance=locked");
    }
  }, [data, pathname, effectiveRole, isSuperOrDev, router]);

  if (!data?.enabled) return null;

  const isDeploy = data.source === "deployment";
  const isOffline = data.source === "offline";
  const isLocked = Boolean(data.blockAccess);

  const handleQuickTurnOff = async () => {
    if (!isSuperOrDev || turningOff) return;
    setTurningOff(true);
    const res = await setMaintenanceBannerAction(false, undefined, false);
    setTurningOff(false);
    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to turn off maintenance banner");
      return;
    }
    setData(res.data);
    dispatchMaintenanceUpdate(res.data);
    toast.success("Maintenance banner turned off");
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        isLocked
          ? "w-full border-b border-red-500/40 bg-red-500/15 px-4 py-2.5 text-red-950 dark:text-red-200"
          : "w-full border-b border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-amber-950 dark:text-amber-200"
      }
    >
      <div className="mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div
            className={
              isLocked
                ? "mt-0.5 sm:mt-0 flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500/25 text-red-800 dark:text-red-200"
                : "mt-0.5 sm:mt-0 flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-500/25 text-amber-800 dark:text-amber-200"
            }
          >
            {isLocked ? (
              <LockIcon className="size-3.5" />
            ) : isOffline ? (
              <AlertTriangleIcon className="size-3.5" />
            ) : (
              <WrenchIcon className="size-3.5" />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm min-w-0">
            <span className="font-semibold">
              {isLocked
                ? "Maintenance Lockdown:"
                : isDeploy
                  ? "Platform Update:"
                  : isOffline
                    ? "Service Updating:"
                    : "Maintenance Mode:"}
            </span>
            <span className={isLocked ? "text-red-900 dark:text-red-100" : "text-amber-900 dark:text-amber-100"}>
              {data.message}
            </span>
            {isLocked ? (
              <span className="text-[11px] font-medium text-red-800/90 dark:text-red-300/90">
                (Dashboard access blocked - user sessions preserved)
              </span>
            ) : (
              isSuperOrDev && (data.deployedRevision || data.updatedBy) && (
                <span className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                  {data.deployedRevision
                    ? `(${data.deployedRevision})`
                    : data.updatedBy
                      ? `(Set by ${data.updatedBy})`
                      : ""}
                </span>
              )
            )}
          </div>
        </div>

        {isSuperOrDev && !isOffline && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={turningOff}
            onClick={handleQuickTurnOff}
            className={
              isLocked
                ? "h-7 shrink-0 border-red-600/40 bg-background/80 px-2.5 text-xs font-semibold text-red-900 hover:bg-background dark:text-red-100"
                : "h-7 shrink-0 border-amber-600/40 bg-background/80 px-2.5 text-xs font-semibold text-amber-900 hover:bg-background dark:text-amber-100"
            }
          >
            {turningOff ? (
              <Loader2Icon className="size-3 animate-spin mr-1" />
            ) : (
              <CheckCircle2Icon className="size-3 mr-1" />
            )}
            Turn Off
          </Button>
        )}
      </div>
    </div>
  );
}

export function MaintenanceControl() {
  const { currentUser } = useAuthStore();
  const isSuperOrDev =
    currentUser?.role === "Super Administrator" || currentUser?.role === "Developer";

  const [data, setData] = React.useState<MaintenanceBannerData | null>(null);
  const [open, setOpen] = React.useState(false);
  const [message, setMessage] = React.useState(PRESET_MESSAGES[0].text);
  const [blockAccess, setBlockAccess] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!isSuperOrDev) return;
    let active = true;
    const load = () => {
      getMaintenanceBannerAction()
        .then((res) => {
          if (!active) return;
          setData(res);
          if (res.message) setMessage(res.message);
          setBlockAccess(Boolean(res.blockAccess));
        })
        .catch(() => {
          // ignore
        });
    };

    load();
    const onCustom = (evt: Event) => {
      const detail = (evt as CustomEvent<MaintenanceBannerData>).detail;
      if (detail && active) {
        setData(detail);
        if (detail.message) setMessage(detail.message);
        setBlockAccess(Boolean(detail.blockAccess));
      }
    };
    window.addEventListener(MAINTENANCE_EVENT, onCustom);
    return () => {
      active = false;
      window.removeEventListener(MAINTENANCE_EVENT, onCustom);
    };
  }, [isSuperOrDev]);

  if (!isSuperOrDev) return null;

  const enabled = Boolean(data?.enabled);
  const currentlyLocked = Boolean(enabled && data?.blockAccess);

  const handleSave = async (nextEnabled: boolean) => {
    if (saving) return;
    setSaving(true);
    const res = await setMaintenanceBannerAction(
      nextEnabled,
      message.trim() || undefined,
      nextEnabled ? blockAccess : false
    );
    setSaving(false);

    if (!res.success || !res.data) {
      toast.error(res.error || "Failed to update maintenance banner");
      return;
    }

    setData(res.data);
    setBlockAccess(Boolean(res.data.blockAccess));
    dispatchMaintenanceUpdate(res.data);
    setOpen(false);
    toast.success(
      !nextEnabled
        ? "Maintenance mode turned OFF - user access restored"
        : res.data.blockAccess
          ? "Maintenance Lockdown turned ON (sessions preserved)"
          : "Maintenance banner turned ON"
    );
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          if (data?.message) setMessage(data.message);
          setBlockAccess(Boolean(data?.blockAccess));
          setOpen(true);
        }}
        title="Manage maintenance banner & dashboard lockdown"
        className={`h-8 text-xs font-semibold gap-1.5 ${
          currentlyLocked
            ? "border-red-500/60 bg-red-500/20 text-red-900 hover:bg-red-500/30 dark:text-red-200"
            : enabled
              ? "border-amber-500/60 bg-amber-500/20 text-amber-900 hover:bg-amber-500/30 dark:text-amber-200"
              : "text-muted-foreground hover:text-foreground"
        }`}
      >
        {enabled && (
          <span
            className={`size-2 rounded-full animate-pulse ${
              currentlyLocked ? "bg-red-500" : "bg-amber-500"
            }`}
          />
        )}
        {currentlyLocked ? (
          <LockIcon className="size-3.5" />
        ) : (
          <WrenchIcon className="size-3.5" />
        )}
        <span className="hidden sm:inline">
          {currentlyLocked
            ? "Maintenance: LOCKED"
            : enabled
              ? "Maintenance: ON"
              : "Maintenance"}
        </span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {blockAccess ? (
                <LockIcon className="size-5 text-red-600" />
              ) : (
                <WrenchIcon className="size-5 text-amber-600" />
              )}
              Maintenance Banner Control
            </DialogTitle>
            <DialogDescription className="text-xs">
              Super Administrator & Developer control. Manage the site-wide maintenance notice and optional dashboard access lockdown.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Current Status</span>
              <Badge
                variant={enabled ? "destructive" : "secondary"}
                className={
                  currentlyLocked
                    ? "bg-red-500/20 text-red-900 border-red-500/40 dark:text-red-200"
                    : enabled
                      ? "bg-amber-500/20 text-amber-900 border-amber-500/40 dark:text-amber-200"
                      : ""
                }
              >
                {currentlyLocked
                  ? "Locked (Dashboard Blocked — Sessions Preserved)"
                  : enabled
                    ? data?.source === "deployment"
                      ? "Active (Auto — Azure Deployment)"
                      : "Active (Banner Only)"
                    : "Off"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Runtime</span>
              <span className="font-semibold uppercase">{data?.runtime || "local"}</span>
            </div>
            {(data?.dashboardRevision || data?.strapiRevision) && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground shrink-0">Azure Revision</span>
                <span className="font-mono text-[11px] truncate">
                  {data.dashboardRevision || data.strapiRevision}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold">Maintenance Type</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setBlockAccess(false);
                  if (message === PRESET_MESSAGES[1].text) {
                    setMessage(PRESET_MESSAGES[0].text);
                  }
                }}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  !blockAccess
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <WrenchIcon className="size-3.5 text-amber-600" />
                  Banner Only
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground leading-snug">
                  Shows warning banner across login and dashboard; staff can still work.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBlockAccess(true);
                  if (
                    !message.trim() ||
                    message === PRESET_MESSAGES[0].text ||
                    message === PRESET_MESSAGES[2].text
                  ) {
                    setMessage(PRESET_MESSAGES[1].text);
                  }
                }}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  blockAccess
                    ? "border-red-500 bg-red-500/10"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <LockIcon className="size-3.5 text-red-600" />
                  Block Dashboard Access
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground leading-snug">
                  Keeps all sessions logged in, redirects staff to the login page, and resumes their dashboard once turned off.
                </p>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="maintenance-msg" className="text-xs font-semibold">
                Banner Message
              </Label>
              <div className="flex flex-wrap items-center gap-1">
                {PRESET_MESSAGES.map((preset) => (
                  <Button
                    key={preset.label}
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setMessage(preset.text);
                      setBlockAccess(preset.blockAccess);
                    }}
                    className="h-6 px-2 text-[11px]"
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>
            <Textarea
              id="maintenance-msg"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={PRESET_MESSAGES[0].text}
              className="text-xs"
            />
          </div>

          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-900 dark:text-amber-200 flex gap-2">
            <AlertTriangleIcon className="size-4 shrink-0 mt-0.5" />
            <div>
              Azure deployments automatically turn ON <strong>Banner Only</strong> mode. Super Administrators and Developers keep full access even during <strong>Block Dashboard Access</strong>.
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            {enabled ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={saving}
                  onClick={() => handleSave(true)}
                >
                  {saving && <Loader2Icon className="size-3.5 animate-spin mr-1.5" />}
                  Save Changes
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving}
                  onClick={() => handleSave(false)}
                >
                  {saving && <Loader2Icon className="size-3.5 animate-spin mr-1.5" />}
                  Turn OFF Maintenance
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving}
                  onClick={() => handleSave(true)}
                  className={
                    blockAccess
                      ? "bg-red-600 text-white hover:bg-red-700"
                      : "bg-amber-600 text-white hover:bg-amber-700"
                  }
                >
                  {saving && <Loader2Icon className="size-3.5 animate-spin mr-1.5" />}
                  {blockAccess
                    ? "Enable Maintenance Lockdown"
                    : "Turn ON Maintenance Banner"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
