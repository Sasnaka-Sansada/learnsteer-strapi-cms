"use client";

import * as React from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
  MailIcon,
  SearchIcon,
  CheckCircle2Icon,
  XCircleIcon,
  ClockIcon,
  Trash2Icon,
} from "lucide-react";
import { useEmailStore } from "@/features/emails/store";
import { EmailEventType } from "@/types";
import { CreationDialogs } from "@/components/curriculum/creation-dialogs";
import { LessonDetailDrawer } from "@/components/curriculum/lesson-detail-drawer";

export default function EmailLogsPage() {
  const { logs, clearLogs, loadLogs } = useEmailStore();
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filteredLogs = logs.filter((log) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      log.recipient.toLowerCase().includes(q) ||
      log.subject.toLowerCase().includes(q) ||
      log.eventType.toLowerCase().includes(q)
    );
  });

  const getEventBadge = (eventType: EmailEventType) => {
    switch (eventType) {
      case "Content Approved":
      case "Content Published":
        return (
          <Badge className="bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[11px]">
            {eventType}
          </Badge>
        );
      case "Content Submitted for Review":
        return (
          <Badge className="bg-amber-600/15 text-amber-700 dark:text-amber-400 border-amber-500/30 text-[11px]">
            {eventType}
          </Badge>
        );
      case "Content Revision Requested":
        return (
          <Badge className="bg-rose-600/15 text-rose-700 dark:text-rose-400 border-rose-500/30 text-[11px]">
            {eventType}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-[11px]">
            {eventType}
          </Badge>
        );
    }
  };

  return (
    <>
        <div className="flex flex-1 flex-col gap-6 p-4 lg:p-6 pb-12">
          {/* Header Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl border border-border/80 bg-linear-to-r from-primary/5 via-card to-card p-6 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-primary font-semibold text-xs uppercase tracking-wider">
                <MailIcon className="size-4" />
                Automated Notification Microservice
              </div>
              <h2 className="text-2xl font-bold tracking-tight">
                Email Dispatch Audit Logs
              </h2>
              <p className="text-sm text-muted-foreground max-w-2xl">
                Real-time transactional audit trail of automated email notifications dispatched for submissions, approvals, editorial reviews, and onboarding.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  const res = await clearLogs();
                  if (res.success) toast.info("Notification log history cleared");
                  else toast.error(res.error || "Could not clear the log");
                }}
              >
                <Trash2Icon className="size-3.5 mr-1.5" />
                Clear Logs
              </Button>
            </div>
          </div>

          {/* Logs Table */}
          <Card className="border-border/80 shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="relative w-full sm:w-72">
                  <SearchIcon className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Search logs by recipient, subject, event..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-8 h-9 text-xs"
                  />
                </div>
                <div className="text-xs text-muted-foreground">
                  Showing {filteredLogs.length} dispatched emails
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="text-xs font-semibold">Event Type</TableHead>
                      <TableHead className="text-xs font-semibold">Recipient & Role</TableHead>
                      <TableHead className="text-xs font-semibold">Subject</TableHead>
                      <TableHead className="text-xs font-semibold">Timestamp</TableHead>
                      <TableHead className="text-xs font-semibold text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLogs.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="h-28 text-center text-xs text-muted-foreground"
                        >
                          No notification events logged.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell>{getEventBadge(log.eventType)}</TableCell>

                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-semibold text-xs text-foreground">
                                {log.recipient}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {log.recipientRole}
                              </span>
                            </div>
                          </TableCell>

                          <TableCell className="text-xs font-medium max-w-xs truncate">
                            {log.subject}
                          </TableCell>

                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {log.timestamp}
                          </TableCell>

                          <TableCell className="text-right">
                            {log.status === "Failed" ? (
                              <Badge
                                variant="outline"
                                title={log.error}
                                className="border-rose-500/40 text-rose-600 bg-rose-500/10 text-[10px]"
                              >
                                <XCircleIcon className="size-2.5 mr-1" />
                                Failed
                              </Badge>
                            ) : log.status === "Queued" ? (
                              <Badge
                                variant="outline"
                                className="border-amber-500/40 text-amber-600 bg-amber-500/10 text-[10px]"
                              >
                                <ClockIcon className="size-2.5 mr-1" />
                                Queued
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-emerald-500/40 text-emerald-600 bg-emerald-500/10 text-[10px]"
                              >
                                <CheckCircle2Icon className="size-2.5 mr-1" />
                                Delivered
                              </Badge>
                            )}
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

        <CreationDialogs />
        <LessonDetailDrawer />
      </>
  );
}
