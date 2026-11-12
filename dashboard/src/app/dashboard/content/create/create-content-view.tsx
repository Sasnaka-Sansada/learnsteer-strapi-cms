"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  BookOpenIcon,
  SparklesIcon,
  SendIcon,
  SaveIcon,
  XIcon,
  CheckCircle2Icon,
  ClockIcon,
  ArrowLeftIcon,
  MailIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
const BlockNoteEditor = dynamic(
  () => import("@/components/editor/blocknote-editor").then((mod) => mod.BlockNoteEditor),
  { ssr: false }
);
import { HeaderMediaPreview } from "@/components/content/header-media-preview";
import { useContentStore } from "@/features/content/store";
import { useAuthStore } from "@/features/authentication/store";
import { useUserStore } from "@/features/users/store";
import { CreateContentSchema } from "@/lib/validations";
import { ContentCategory, ContentType, TargetDifficulty, HeaderMedia, EducationalContent, User } from "@/types";

export default function CreateResourcePage() {
  const router = useRouter();
  const { addContent } = useContentStore();
  const { currentUser } = useAuthStore();
  const { users } = useUserStore();

  const approvers = users.filter(
    (u) => u.role === "Content Approver" || u.role === "Super Administrator"
  );

  // Form states
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<ContentCategory>(
    "Artificial Intelligence & ML"
  );
  const [type, setType] = React.useState<ContentType>("Interactive Course");
  const [targetLevel, setTargetLevel] =
    React.useState<TargetDifficulty>("Intermediate");
  const [targetMinutes, setTargetMinutes] = React.useState(30);
  const [summary, setSummary] = React.useState("");
  const [bodyHtml, setBodyHtml] = React.useState(
    "<h2>Introduction & Overview</h2><p>Provide a comprehensive overview of the core concepts, practical industry applications, and architectural trade-offs...</p><h3>Learning Objectives</h3><ul><li>Understand fundamental principles and algorithms</li><li>Implement production-ready solutions</li><li>Analyze performance benchmarks</li></ul>"
  );
  const [headerMedia, setHeaderMedia] = React.useState<HeaderMedia | undefined>({
    type: "image",
    url: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200",
    caption: "Modern Technical Curriculum",
  });
  const [reviewer, setReviewer] = React.useState(
    approvers[0]?.name || "Dr. Sarah Jenkins"
  );
  const [tagsString, setTagsString] = React.useState("AI, Tutorial, Deep Learning");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Modals
  const [isSuccessOpen, setIsSuccessOpen] = React.useState(false);
  const [createdResource, setCreatedResource] = React.useState<EducationalContent | null>(null);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = React.useState(false);

  const hasUnsavedChanges = Boolean(
    title.trim() || summary.trim() || bodyHtml.length > 50
  );

  // Handle "Request Publish"
  const handleRequestPublish = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const tags = tagsString
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    // Strip HTML tags for preview snippet
    const bodyPreview = bodyHtml.replace(/<[^>]*>?/gm, "").slice(0, 300);

    const validation = CreateContentSchema.safeParse({
      title,
      category,
      type,
      targetLevel,
      targetMinutes,
      summary,
      bodyPreview,
      bodyHtml,
      headerMedia,
      reviewer,
      tags,
      status: "Pending Review",
    });

    if (!validation.success) {
      const fieldErrors: Record<string, string> = {};
      validation.error.issues.forEach((issue) => {
        if (issue.path[0]) {
          fieldErrors[issue.path[0].toString()] = issue.message;
        }
      });
      setErrors(fieldErrors);
      toast.error("Please fill in all required curriculum details");
      return;
    }

    const authorUser: User = currentUser || {
      id: "author",
      name: "Content Author",
      email: "author@learnsteer.lk",
      role: "Content Creator",
      createdAt: new Date().toISOString().split("T")[0],
      status: "Active",
      lastActive: "—",
    };

    setIsSubmitting(true);

    setTimeout(() => {
      const resource = addContent(validation.data, authorUser);
      setCreatedResource(resource);
      setIsSubmitting(false);
      setIsSuccessOpen(true);
    }, 400);
  };

  // Handle "Save as Draft" from cancel popup or header
  const handleSaveAsDraft = () => {
    const tags = tagsString
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const finalTitle = title.trim() || "Untitled Educational Resource";
    const bodyPreview = bodyHtml.replace(/<[^>]*>?/gm, "").slice(0, 300);

    const authorUser: User = currentUser || {
      id: "author",
      name: "Content Author",
      email: "author@learnsteer.lk",
      role: "Content Creator",
      createdAt: new Date().toISOString().split("T")[0],
      status: "Active",
      lastActive: "—",
    };

    addContent(
      {
        title: finalTitle,
        category,
        type,
        targetLevel,
        targetMinutes,
        summary: summary || "Draft curriculum module in preparation.",
        bodyPreview,
        bodyHtml,
        headerMedia,
        reviewer,
        tags: tags.length ? tags : ["Draft"],
        status: "Draft",
      },
      authorUser
    );

    toast.success(`Draft "${finalTitle}" saved successfully!`);
    setIsCancelConfirmOpen(false);
    router.push("/dashboard/content");
  };

  // Handle Cancel Click
  const handleCancelClick = () => {
    if (hasUnsavedChanges) {
      setIsCancelConfirmOpen(true);
    } else {
      router.push("/dashboard/content");
    }
  };

  return (
    <>

        {/* Page Container */}
        <div className="flex flex-1 flex-col gap-6 p-4 lg:p-6 max-w-5xl mx-auto w-full pb-20">
          {/* Top Actions Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-9"
                onClick={handleCancelClick}
                title="Back to Content Library"
              >
                <ArrowLeftIcon className="size-4" />
              </Button>
              <div>
                <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
                  <BookOpenIcon className="size-5 text-primary" />
                  Create Educational Resource
                </h1>
                <p className="text-xs text-muted-foreground">
                  LearnSteer 2.0 Authoring Studio & Rich Curriculum Builder
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancelClick}
              >
                <XIcon className="size-4 mr-1" />
                Cancel
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleSaveAsDraft}
              >
                <SaveIcon className="size-4 mr-1" />
                Save Draft
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleRequestPublish}
                disabled={isSubmitting}
                className="bg-primary text-primary-foreground shadow-xs font-semibold px-4"
              >
                {isSubmitting ? (
                  "Submitting..."
                ) : (
                  <>
                    <SendIcon className="size-3.5 mr-1.5" />
                    Submit for Review
                  </>
                )}
              </Button>
            </div>
          </div>

          <form onSubmit={handleRequestPublish} className="space-y-6">
            {/* 1. Header Media & Banner Preview */}
            <HeaderMediaPreview
              value={headerMedia}
              onChange={setHeaderMedia}
            />

            {/* 2. Core Curriculum Metadata */}
            <Card className="border-border/80 shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold">
                  Curriculum Metadata & Configuration
                </CardTitle>
                <CardDescription className="text-xs">
                  Define discipline classification, difficulty grading, and reviewer assignment.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Title */}
                <div className="space-y-1.5">
                  <Label htmlFor="title" className="text-xs font-semibold">
                    Lesson / Resource Title *
                  </Label>
                  <Input
                    id="title"
                    placeholder="e.g. Distributed Consensus: Raft Protocol Implementation in Go"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={errors.title ? "border-destructive" : ""}
                  />
                  {errors.title && (
                    <p className="text-xs text-destructive">{errors.title}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Category */}
                  <div className="space-y-1.5">
                    <Label htmlFor="category" className="text-xs font-semibold">
                      Curriculum Category *
                    </Label>
                    <Select
                      value={category}
                      onValueChange={(val) => {
                        if (val) setCategory(val as ContentCategory);
                      }}
                    >
                      <SelectTrigger id="category" className="w-full text-xs">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Artificial Intelligence & ML">
                          Artificial Intelligence & ML
                        </SelectItem>
                        <SelectItem value="Full-Stack Web Development">
                          Full-Stack Web Development
                        </SelectItem>
                        <SelectItem value="Data Structures & Algorithms">
                          Data Structures & Algorithms
                        </SelectItem>
                        <SelectItem value="Cloud Architecture & DevOps">
                          Cloud Architecture & DevOps
                        </SelectItem>
                        <SelectItem value="Cybersecurity & Systems">
                          Cybersecurity & Systems
                        </SelectItem>
                        <SelectItem value="Mobile App Development">
                          Mobile App Development
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Format */}
                  <div className="space-y-1.5">
                    <Label htmlFor="type" className="text-xs font-semibold">
                      Content Format *
                    </Label>
                    <Select
                      value={type}
                      onValueChange={(val) => {
                        if (val) setType(val as ContentType);
                      }}
                    >
                      <SelectTrigger id="type" className="w-full text-xs">
                        <SelectValue placeholder="Select format" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Interactive Course">
                          Interactive Course
                        </SelectItem>
                        <SelectItem value="Technical Guide">
                          Technical Guide
                        </SelectItem>
                        <SelectItem value="Coding Lab">Coding Lab</SelectItem>
                        <SelectItem value="Video Lesson">Video Lesson</SelectItem>
                        <SelectItem value="Assessment Quiz">
                          Assessment Quiz
                        </SelectItem>
                        <SelectItem value="Narrative Chapter">
                          Narrative Chapter
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Difficulty Level */}
                  <div className="space-y-1.5">
                    <Label htmlFor="level" className="text-xs font-semibold">
                      Target Level *
                    </Label>
                    <Select
                      value={targetLevel}
                      onValueChange={(val) => {
                        if (val) setTargetLevel(val as TargetDifficulty);
                      }}
                    >
                      <SelectTrigger id="level" className="w-full text-xs">
                        <SelectValue placeholder="Select difficulty" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Beginner">Beginner</SelectItem>
                        <SelectItem value="Intermediate">
                          Intermediate
                        </SelectItem>
                        <SelectItem value="Advanced">Advanced</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Duration */}
                  <div className="space-y-1.5">
                    <Label htmlFor="minutes" className="text-xs font-semibold">
                      Estimated Duration (mins) *
                    </Label>
                    <Input
                      id="minutes"
                      type="number"
                      min="1"
                      value={targetMinutes}
                      onChange={(e) => setTargetMinutes(Number(e.target.value))}
                      className="text-xs"
                    />
                  </div>

                  {/* Assigned Reviewer */}
                  <div className="space-y-1.5">
                    <Label htmlFor="reviewer" className="text-xs font-semibold">
                      Designated Approver *
                    </Label>
                    <Select
                      value={reviewer}
                      onValueChange={(val) => {
                        if (val) setReviewer(val);
                      }}
                    >
                      <SelectTrigger id="reviewer" className="w-full text-xs">
                        <SelectValue placeholder="Select reviewer" />
                      </SelectTrigger>
                      <SelectContent>
                        {approvers.map((appr) => (
                          <SelectItem key={appr.id} value={appr.name}>
                            {appr.name} ({appr.role.split(" ")[0]})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Summary / Abstract */}
                <div className="space-y-1.5">
                  <Label htmlFor="summary" className="text-xs font-semibold">
                    Lesson Abstract & Summary *
                  </Label>
                  <Textarea
                    id="summary"
                    rows={2}
                    placeholder="Brief description of the core concepts, prerequisites, and learning objectives..."
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    className={errors.summary ? "border-destructive" : ""}
                  />
                  {errors.summary && (
                    <p className="text-xs text-destructive">{errors.summary}</p>
                  )}
                </div>

                {/* Tags */}
                <div className="space-y-1.5">
                  <Label htmlFor="tags" className="text-xs font-semibold">
                    Curriculum Tags (comma-separated)
                  </Label>
                  <Input
                    id="tags"
                    placeholder="e.g. Next.js 15, TypeScript, React 19, Server Actions"
                    value={tagsString}
                    onChange={(e) => setTagsString(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </CardContent>
            </Card>

            {/* 3. BlockNote Rich Text Editor */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-semibold flex items-center gap-1.5">
                    <SparklesIcon className="size-4 text-primary" />
                    Interactive Lesson Body (BlockNote Rich Text Editor) *
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Compose full technical lessons, code snippets, interactive headings, embedded media, and equations.
                  </p>
                </div>
              </div>

              <BlockNoteEditor
                content={bodyHtml}
                onChange={(html) => setBodyHtml(html)}
              />
            </div>

            {/* Bottom Submit Actions */}
            <div className="flex items-center justify-between border-t pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={handleCancelClick}
              >
                Cancel
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleSaveAsDraft}
                >
                  <SaveIcon className="size-4 mr-1" />
                  Save Draft
                </Button>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-primary text-primary-foreground shadow-xs font-semibold px-6"
                >
                  <SendIcon className="size-3.5 mr-1.5" />
                  Submit for Review
                </Button>
              </div>
            </div>
          </form>
        </div>

        {/* Success Popup Modal */}
        <Dialog open={isSuccessOpen} onOpenChange={setIsSuccessOpen}>
          <DialogContent className="sm:max-w-md text-center">
            <div className="mx-auto size-14 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1 shrink-0">
              <CheckCircle2Icon className="size-8" />
            </div>

            <DialogHeader className="text-center">
              <DialogTitle className="text-xl font-bold text-foreground">
                Lesson Submitted fo Review!
              </DialogTitle>
              <DialogDescription className="text-sm text-foreground/80 font-medium mt-2">
                Your lesson is under review, you will be notified by email.
              </DialogDescription>
            </DialogHeader>

            {createdResource && (
              <div className="rounded-lg bg-muted/60 p-3.5 text-left text-xs space-y-1.5 my-2 border overflow-hidden">
                <div className="font-semibold text-foreground truncate" title={createdResource.title}>
                  {createdResource.title}
                </div>
                <div className="text-muted-foreground flex items-center justify-between gap-2">
                  <span className="truncate">Category: {createdResource.category}</span>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    {createdResource.type}
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5 text-primary text-[11px] font-medium pt-1 min-w-0">
                  <MailIcon className="size-3.5 shrink-0" />
                  <span className="truncate" title={`Notification sent to ${createdResource.reviewer}`}>Notification sent to {createdResource.reviewer}</span>
                </div>
              </div>
            )}

            <DialogFooter className="flex-col sm:flex-col gap-2 pt-2">
              <Button
                type="button"
                className="w-full"
                onClick={() => router.push("/dashboard/approval")}
              >
                <ClockIcon className="size-4 mr-2 shrink-0" />
                View in Approval Queue
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => router.push("/dashboard/content")}
              >
                Back to Content Catalog
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Cancel Confirmation Dialog: "Save as Draft" or "Cancel" */}
        <Dialog
          open={isCancelConfirmOpen}
          onOpenChange={setIsCancelConfirmOpen}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-lg font-bold">
                Save as Draft or Discard Changes?
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed">
                You have unsaved changes in this educational resource. Would you like to save your draft or cancel and discard changes?
              </DialogDescription>
            </DialogHeader>

            <DialogFooter className="flex-col sm:flex-col gap-2 pt-2">
              <Button
                type="button"
                className="w-full"
                onClick={handleSaveAsDraft}
              >
                <SaveIcon className="size-4 mr-2" />
                Save as Draft
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                onClick={() => {
                  setIsCancelConfirmOpen(false);
                  router.push("/dashboard/content");
                }}
              >
                <XIcon className="size-4 mr-2" />
                Cancel & Discard Changes
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => setIsCancelConfirmOpen(false)}
              >
                Keep Editing
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
  );
}
