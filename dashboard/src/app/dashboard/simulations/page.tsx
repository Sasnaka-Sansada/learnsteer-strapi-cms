"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  SparklesIcon,
  CheckCircle2Icon,
  ClockIcon,
  UsersIcon,
  RotateCcwIcon,
  Loader2Icon,
  SearchIcon,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getSimulationLogsAction,
  resetAllSimulationsAction,
  type SimulationLogsResponse,
} from "@/actions/simulations";
import { useAuthStore } from "@/features/authentication/store";

function formatDuration(sec: number | null) {
  if (sec === null || sec === undefined) return "—";
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

function eventBadge(type: string) {
  switch (type) {
    case "completed":
      return (
        <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px]">
          Completed
        </Badge>
      );
    case "re_enabled":
      return (
        <Badge className="bg-amber-600/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[10px]">
          Re-enabled
        </Badge>
      );
    case "reset_all":
      return (
        <Badge className="bg-violet-600/15 text-violet-700 dark:text-violet-400 border-violet-500/30 text-[10px]">
          Reset All
        </Badge>
      );
    default:
      return (
        <Badge variant="outline" className="text-[10px]">
          Marked Done
        </Badge>
      );
  }
}

export default function SimulationsPage() {
  const { currentUser } = useAuthStore();
  const [data, setData] = React.useState<SimulationLogsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [resetting, setResetting] = React.useState(false);
  const [query, setQuery] = React.useState("");

  const canResetAll =
    currentUser?.role === "Super Administrator" || currentUser?.role === "Developer";

  const loadLogs = React.useCallback(async () => {
    setLoading(true);
    const res = await getSimulationLogsAction();
    if (res.success && res.data) {
      setData(res.data);
    } else {
      toast.error(res.error || "Failed to load simulation logs.");
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleResetAll = async () => {
    if (!window.confirm("Reset simulation status for ALL users so everyone goes through the current simulation version on their next visit?")) {
      return;
    }
    setResetting(true);
    const res = await resetAllSimulationsAction();
    setResetting(false);
    if (res.success) {
      toast.success(`Reset simulation for ${res.data?.resetCount ?? 0} staff profiles.`);
      loadLogs();
    } else {
      toast.error(res.error || "Failed to reset simulations.");
    }
  };

  const filteredLogs = React.useMemo(() => {
    const logs = data?.logs || [];
    if (!query.trim()) return logs;
    const q = query.toLowerCase();
    return logs.filter(
      (l) =>
        l.userName.toLowerCase().includes(q) ||
        l.userEmail.toLowerCase().includes(q) ||
        l.userRole.toLowerCase().includes(q) ||
        l.simulationVersion.toLowerCase().includes(q) ||
        l.eventType.toLowerCase().includes(q)
    );
  }, [data, query]);

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 lg:p-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <SparklesIcon className="size-6 text-primary" />
            CMS Simulations &amp; Completion Logs
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track versioned onboarding simulations, completions, durations, and admin resets.
            {data?.currentVersion && (
              <Badge variant="outline" className="ml-2 text-xs font-mono">
                Active Version: {data.currentVersion}
              </Badge>
            )}
          </p>
        </div>

        {canResetAll && (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 font-semibold"
            disabled={resetting}
            onClick={handleResetAll}
          >
            {resetting ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <RotateCcwIcon className="size-4" />
            )}
            Require All Users to Re-run Simulation
          </Button>
        )}
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4">
            <div>
              <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
                Active Staff
              </CardDescription>
              <CardTitle className="text-2xl font-bold mt-0.5">
                {data?.stats.activeUsers ?? "—"}
              </CardTitle>
            </div>
            <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <UsersIcon className="size-4" />
            </div>
          </CardHeader>
        </Card>
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4">
            <div>
              <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
                Completed (Current)
              </CardDescription>
              <CardTitle className="text-2xl font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">
                {data?.stats.completedCurrent ?? "—"}
              </CardTitle>
            </div>
            <div className="size-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2Icon className="size-4" />
            </div>
          </CardHeader>
        </Card>
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4">
            <div>
              <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
                Pending (Current)
              </CardDescription>
              <CardTitle className="text-2xl font-bold mt-0.5 text-amber-600 dark:text-amber-400">
                {data?.stats.pendingCurrent ?? "—"}
              </CardTitle>
            </div>
            <div className="size-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <ClockIcon className="size-4" />
            </div>
          </CardHeader>
        </Card>
        <Card className="shadow-xs border-border/80">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4">
            <div>
              <CardDescription className="text-[11px] font-semibold uppercase tracking-wider">
                Total Completions
              </CardDescription>
              <CardTitle className="text-2xl font-bold mt-0.5">
                {data?.stats.totalCompletions ?? "—"}
              </CardTitle>
            </div>
            <div className="size-9 rounded-lg bg-violet-500/10 text-violet-600 flex items-center justify-center">
              <SparklesIcon className="size-4" />
            </div>
          </CardHeader>
        </Card>
      </div>

      {/* Logs Table */}
      <Card className="shadow-xs border-border/80">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base font-semibold">
              Simulation Activity &amp; Completion Logs ({filteredLogs.length})
            </CardTitle>
            <div className="relative w-full sm:w-72">
              <SearchIcon className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search user, role, version..."
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="text-xs font-semibold">User</TableHead>
                  <TableHead className="text-xs font-semibold">Role</TableHead>
                  <TableHead className="text-xs font-semibold">Event</TableHead>
                  <TableHead className="text-xs font-semibold">Version</TableHead>
                  <TableHead className="text-xs font-semibold">Steps</TableHead>
                  <TableHead className="text-xs font-semibold">Duration</TableHead>
                  <TableHead className="text-xs font-semibold">Triggered By</TableHead>
                  <TableHead className="text-xs font-semibold">Date &amp; Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-muted-foreground text-xs">
                      <Loader2Icon className="size-4 animate-spin inline mr-2" />
                      Loading simulation logs...
                    </TableCell>
                  </TableRow>
                ) : filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-32 text-center text-muted-foreground text-xs">
                      No simulation logs recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold text-xs">{log.userName}</span>
                          <span className="text-[11px] text-muted-foreground">{log.userEmail}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {log.userRole}
                      </TableCell>
                      <TableCell>{eventBadge(log.eventType)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {log.simulationVersion}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {log.completedSteps != null && log.totalSteps != null
                          ? `${log.completedSteps} / ${log.totalSteps}`
                          : "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDuration(log.durationSeconds)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {log.triggeredBy || "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {log.createdAt
                          ? new Date(log.createdAt).toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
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
  );
}
