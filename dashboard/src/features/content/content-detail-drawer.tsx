"use client";

import * as React from "react";
import { toast } from "sonner";
import { EducationalContent } from "@/types";
import { useContentStore } from "@/features/content/store";
import { useAuthStore } from "@/features/authentication/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  ClockIcon,
  UserIcon,
  TagIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
  SendIcon,
  GlobeIcon,
  BookOpenIcon,
  MessageSquareQuoteIcon,
  ExternalLinkIcon,
} from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";

export function ContentDetailDrawer({
  item,
  trigger,
}: {
  item: EducationalContent;
  trigger?: React.ReactNode;
}) {
  const isMobile = useIsMobile();
  const { currentUser } = useAuthStore();
  const {
    submitForReview,
    approveContent,
    requestRevision,
    publishContent,
  } = useContentStore();

  const [revisionNotes, setRevisionNotes] = React.useState(
    item.reviewNotes || ""
  );
  const [isRevisionMode, setIsRevisionMode] = React.useState(false);
  const [isOpen, setIsOpen] = React.useState(false);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Published":
        return (
          <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white border-0">
            <CheckCircle2Icon className="size-3 mr-1" />
            Published
          </Badge>
        );
      case "Approved":
        return (
          <Badge className="bg-blue-600 hover:bg-blue-700 text-white border-0">
            <CheckCircle2Icon className="size-3 mr-1" />
            Approved
          </Badge>
        );
      case "Pending Review":
        return (
          <Badge className="bg-amber-600 hover:bg-amber-700 text-white border-0">
            <ClockIcon className="size-3 mr-1" />
            Pending
          </Badge>
        );
      case "Needs Revision":
        return (
          <Badge className="bg-rose-600 hover:bg-rose-700 text-white border-0">
            <AlertCircleIcon className="size-3 mr-1" />
            Needs Revision
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            Draft
          </Badge>
        );
    }
  };

  const isSuperAdmin = currentUser?.role === "Super Administrator";
  const isApprover =
    currentUser?.role === "Content Approver" ||
    currentUser?.role === "Administrator" ||
    currentUser?.role === "Developer" ||
    isSuperAdmin;

  const getYoutubeEmbedUrl = (videoUrl: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = videoUrl.match(regExp);
    if (match && match[2].length === 11) {
      return `https://www.youtube-nocookie.com/embed/${match[2]}`;
    }
    return videoUrl;
  };

  return (
    <Drawer open={isOpen} onOpenChange={setIsOpen} swipeDirection={isMobile ? "down" : "right"}>
      {trigger ? (
        <DrawerTrigger render={trigger as React.ReactElement} />
      ) : (
        <DrawerTrigger
          render={
            <Button
              variant="link"
              className="w-fit px-0 text-left font-medium text-foreground hover:underline"
            />
          }
        >
          {item.title}
        </DrawerTrigger>
      )}

      <DrawerContent className="max-w-3xl ml-auto h-full flex flex-col">
        <DrawerHeader className="text-left border-b pb-4">
          <div className="flex items-center gap-2 mb-2">
            {/* {getStatusBadge(item.status)} */}
            <Badge variant="outline">{item.category}</Badge>
            {/* <Badge variant="secondary">{item.type}</Badge> */}
          </div>
          <DrawerTitle className="text-xl font-bold leading-snug">
            {item.title}
          </DrawerTitle>
          <DrawerDescription className="text-sm">
            Content ID: #{item.id} • Version: {item.version} • Target Level:{" "}
            {item.targetLevel} • Est: {item.targetMinutes} mins
          </DrawerDescription>
        </DrawerHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
          {/* Header Media Banner Preview if exists */}
          {item.headerMedia && (
            <div className="overflow-hidden rounded-lg border bg-muted/40">
              {item.headerMedia.type === "video" ? (
                <div className="aspect-video w-full bg-black">
                  {item.headerMedia.url.includes("youtube.com") ||
                  item.headerMedia.url.includes("youtu.be") ? (
                    <iframe
                      src={getYoutubeEmbedUrl(item.headerMedia.url)}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      title="Header Video Preview"
                    />
                  ) : (
                    <video
                      src={item.headerMedia.url}
                      controls
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
              ) : item.headerMedia.type === "image" ? (
                <div className="relative aspect-21/9 max-h-56 w-full overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.headerMedia.url}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 bg-muted/70 text-xs">
                  <span className="font-mono text-muted-foreground truncate">
                    {item.headerMedia.url}
                  </span>
                  <a
                    href={item.headerMedia.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary font-semibold flex items-center gap-1 hover:underline ml-2"
                  >
                    Open <ExternalLinkIcon className="size-3" />
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Review Notes Alert if revisions are needed */}
          {item.reviewNotes && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 space-y-1.5 text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2 font-semibold">
                <MessageSquareQuoteIcon className="size-4 text-amber-600" />
                Reviewer Feedback Notes
              </div>
              <p className="text-xs leading-relaxed">{item.reviewNotes}</p>
            </div>
          )}

          {/* Author & Reviewer Metadata */}
          <div className="grid grid-cols-2 gap-4 rounded-lg bg-muted/50 p-4">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground font-medium">
                Author / Creator
              </span>
              <div className="flex items-center gap-2 font-medium">
                <UserIcon className="size-4 text-primary" />
                <span>{item.author}</span>
              </div>
              <span className="text-xs text-muted-foreground">
                {item.authorEmail}
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground font-medium">
                Assigned Reviewer
              </span>
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2Icon className="size-4 text-emerald-600" />
                <span>{item.reviewer}</span>
              </div>
              <span className="text-xs text-muted-foreground">
                Updated: {item.updatedAt}
              </span>
            </div>
          </div>

          {/* Abstract / Summary */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground flex items-center gap-2">
              <BookOpenIcon className="size-4 text-primary" />
              Summary & Curriculum Objectives
            </h4>
            <p className="text-muted-foreground leading-relaxed">
              {item.summary}
            </p>
          </div>

          <Separator />

          {/* Content Body Preview / Rich Content */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground">Lesson Body Content</h4>
            {item.bodyHtml ? (
              <div
                className="prose prose-sm dark:prose-invert max-w-none rounded-lg border bg-card p-4 leading-relaxed"
                dangerouslySetInnerHTML={{ __html: item.bodyHtml }}
              />
            ) : (
              <div className="rounded-lg border bg-card p-4 text-xs font-mono whitespace-pre-wrap leading-relaxed text-muted-foreground">
                {item.bodyPreview ||
                  "Full interactive module content loaded from LearnSteer Rich Text CMS engine..."}
              </div>
            )}
          </div>

          {/* Tags */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
              <TagIcon className="size-3.5" />
              Curriculum Tags
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="text-xs font-normal">
                  #{tag}
                </Badge>
              ))}
            </div>
          </div>

          {/* Review Feedback Form (For Approvers) */}
          {isRevisionMode && (
            <div className="rounded-xl border border-rose-500/30 p-4 space-y-3 bg-rose-500/5 animate-in fade-in-50">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-semibold text-sm">
                <AlertCircleIcon className="size-4" />
                Required Revisions Feedback
              </div>
              <p className="text-xs text-muted-foreground">
                Detail the changes required before this content can be approved. The author will be notified to revise the material.
              </p>
              <Textarea
                placeholder="Explain what needs to be improved or corrected before approval (minimum 5 characters)..."
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                rows={3}
                className="bg-background text-xs leading-relaxed"
                autoFocus
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="destructive"
                  className="font-medium text-xs gap-1.5"
                  onClick={() => {
                    if (revisionNotes.trim().length < 5) {
                      toast.error("Please enter specific feedback notes (at least 5 characters)");
                      return;
                    }
                    requestRevision(item.id, revisionNotes, currentUser?.name || "Approver");
                    toast.warning("Resource returned to author for revision");
                    setIsRevisionMode(false);
                    setIsOpen(false);
                  }}
                >
                  <SendIcon className="size-3.5" />
                  Send Revision Request
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs"
                  onClick={() => setIsRevisionMode(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        <DrawerFooter className="border-t bg-muted/20 flex-row justify-between items-center">
          <div className="text-xs text-muted-foreground">
            Current role: <strong>{currentUser?.role || "Administrator"}</strong>
          </div>

          <div className="flex items-center gap-2">
            {/* Workflow Action Buttons */}
            {item.status === "Draft" || item.status === "Needs Revision" ? (
              <Button
                size="sm"
                onClick={() => {
                  submitForReview(item.id);
                  toast.success(`"${item.title}" submitted for review!`);
                  setIsOpen(false);
                }}
              >
                <SendIcon className="size-3.5 mr-1.5" />
                Submit for Review
              </Button>
            ) : null}

            {isApprover && item.status === "Pending Review" && (
              <>
                <Button
                  size="sm"
                  variant={isRevisionMode ? "secondary" : "outline"}
                  className="gap-1.5 text-xs font-medium"
                  onClick={() => setIsRevisionMode(!isRevisionMode)}
                >
                  <AlertCircleIcon className="size-3.5 text-rose-500" />
                  {isRevisionMode ? "Hide Revision Form" : "Request Revision"}
                </Button>
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs gap-1.5"
                  onClick={() => {
                    approveContent(item.id, currentUser?.name || "Approver");
                    toast.success(`"${item.title}" approved and published live!`);
                    setIsOpen(false);
                  }}
                >
                  <CheckCircle2Icon className="size-3.5" />
                  Approve & Publish Live
                </Button>
              </>
            )}

            {(isApprover || isSuperAdmin) && item.status === "Approved" && (
              <Button
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
                onClick={() => {
                  publishContent(item.id);
                  toast.success(
                    `"${item.title}" is now published on LearnSteer 2.0!`
                  );
                }}
              >
                <GlobeIcon className="size-3.5 mr-1.5" />
                Publish to LearnSteer 2.0
              </Button>
            )}
          </div>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
