"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetHeader,
  SheetDescription,
  SheetClose,
  SheetFooter,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useCurriculumStore } from "@/features/curriculum/store";
import { useAuthStore } from "@/features/authentication/store";
import {
  ClockIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  SendIcon,
  SparklesIcon,
  AwardIcon,
  FileTextIcon,
  ExternalLinkIcon,
  UserIcon,
  AlertCircleIcon,
  Trash2Icon,
  PencilIcon,
  XIcon,
  PenLineIcon,
} from "lucide-react";
import { CurriculumLesson, CurriculumExam } from "@/types/curriculum";

export function LessonDetailDrawer() {
  const {
    activeDetailItem,
    closeDetail,
    grades,
    submitLessonForReview,
    approveLesson,
    deleteEntity,
    updateEntity,
  } = useCurriculumStore();
  const { currentUser } = useAuthStore();
  const router = useRouter();

  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = React.useState(false);
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState("");
  const [editSummary, setEditSummary] = React.useState("");

  React.useEffect(() => {
    if (activeDetailItem) {
      setEditTitle(activeDetailItem.title || "");
      setEditSummary(activeDetailItem.summary || "");
    }
  }, [activeDetailItem]);

  // Find hierarchy path by traversing tree (handles missing gradeId/moduleId on items)
  const hierarchy = React.useMemo(() => {
    if (!activeDetailItem) return null;
    const itemId = String(activeDetailItem.id);
    const unitId =
      activeDetailItem.unitId != null ? String(activeDetailItem.unitId) : null;
    const subjectId =
      activeDetailItem.subjectId != null
        ? String(activeDetailItem.subjectId)
        : null;
    const gradeId =
      activeDetailItem.gradeId != null
        ? String(activeDetailItem.gradeId)
        : null;
    const moduleId =
      activeDetailItem.moduleId != null
        ? String(activeDetailItem.moduleId)
        : null;

    // 1. Search tree directly for this lesson/exam item
    for (const g of grades) {
      for (const s of g.subjects) {
        for (const m of s.modules) {
          for (const u of m.units) {
            const hasLesson = u.lessons?.some((l) => String(l.id) === itemId);
            const hasExam = u.exams?.some((e) => String(e.id) === itemId);
            if (hasLesson || hasExam) {
              return { gradeObj: g, subjectObj: s, moduleObj: m, unitObj: u };
            }
          }
        }
      }
    }

    // 2. Search tree by unitId
    if (unitId) {
      for (const g of grades) {
        for (const s of g.subjects) {
          for (const m of s.modules) {
            for (const u of m.units) {
              if (String(u.id) === unitId) {
                return { gradeObj: g, subjectObj: s, moduleObj: m, unitObj: u };
              }
            }
          }
        }
      }
    }

    // 3. Search tree by subjectId / gradeId / moduleId
    for (const g of grades) {
      if (gradeId && String(g.id) !== gradeId) continue;
      for (const s of g.subjects) {
        if (subjectId && String(s.id) !== subjectId) continue;
        for (const m of s.modules) {
          if (moduleId && String(m.id) !== moduleId) continue;
          for (const u of m.units) {
            if (unitId && String(u.id) !== unitId) continue;
            return { gradeObj: g, subjectObj: s, moduleObj: m, unitObj: u };
          }
          return {
            gradeObj: g,
            subjectObj: s,
            moduleObj: m,
            unitObj: undefined,
          };
        }
        return {
          gradeObj: g,
          subjectObj: s,
          moduleObj: undefined,
          unitObj: undefined,
        };
      }
    }

    // 4. Fallback direct match
    const gObj = grades.find((g) => String(g.id) === gradeId);
    const sObj = gObj?.subjects.find((s) => String(s.id) === subjectId);
    const mObj = sObj?.modules.find((m) => String(m.id) === moduleId);
    const uObj = mObj?.units.find((u) => String(u.id) === unitId);

    return { gradeObj: gObj, subjectObj: sObj, moduleObj: mObj, unitObj: uObj };
  }, [grades, activeDetailItem]);

  const gradeObj = hierarchy?.gradeObj;
  const subjectObj = hierarchy?.subjectObj;
  const moduleObj = hierarchy?.moduleObj;
  const unitObj = hierarchy?.unitObj;

  if (!activeDetailItem) return null;

  const isLesson = "targetMinutes" in activeDetailItem;
  const lesson = isLesson ? (activeDetailItem as CurriculumLesson) : null;
  const exam = !isLesson ? (activeDetailItem as CurriculumExam) : null;

  // Permission check: Only Super Administrator or Created Person can edit or delete
  const canEditOrDelete = Boolean(
    currentUser &&
    (currentUser.role === "Super Administrator" ||
      (activeDetailItem.author &&
        activeDetailItem.author.toLowerCase() ===
          currentUser.name.toLowerCase()) ||
      ((activeDetailItem as any).instructor &&
        (activeDetailItem as any).instructor.toLowerCase() ===
          currentUser.name.toLowerCase()) ||
      ((activeDetailItem as any).authorEmail &&
        (activeDetailItem as any).authorEmail.toLowerCase() ===
          currentUser.email.toLowerCase())),
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Published":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1">
            <CheckCircle2Icon className="size-3" />
            Published
          </Badge>
        );
      case "Approved":
        return (
          <Badge className="bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30 gap-1">
            <CheckCircle2Icon className="size-3" />
            Approved
          </Badge>
        );
      case "Pending Review":
        return (
          <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 gap-1">
            <ClockIcon className="size-3" />
            Pending
          </Badge>
        );
      case "Needs Revision":
        return (
          <Badge className="bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 gap-1">
            <AlertCircleIcon className="size-3" />
            Needs Revision
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" className="gap-1">
            Draft
          </Badge>
        );
    }
  };

  const handleApprove = () => {
    if (lesson) {
      approveLesson(String(lesson.id), currentUser?.name || "Approver");
      toast.success(
        `"${lesson.title}" approved and published to LearnSteer 2.0!`,
      );
    }
  };

  const handleSubmitReview = () => {
    if (lesson) {
      submitLessonForReview(String(lesson.id));
      toast.success(`Lesson submitted to approval queue`);
    }
  };

  const handleDeleteConfirm = () => {
    const type = isLesson ? "lesson" : "exam";
    deleteEntity(type, activeDetailItem.id);
    toast.success(`${isLesson ? "Lesson" : "Exam"} removed successfully`);
    setIsDeleteConfirmOpen(false);
    closeDetail();
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      toast.error("Title cannot be empty");
      return;
    }
    const type = isLesson ? "lesson" : "exam";
    updateEntity(type, activeDetailItem.id, {
      title: editTitle.trim(),
      summary: editSummary.trim(),
    });
    toast.success("Updated successfully!");
    setIsEditOpen(false);
  };

  return (
    <>
      <Sheet
        open={!!activeDetailItem}
        onOpenChange={(open) => !open && closeDetail()}
      >
        <SheetContent
          side="right"
          className="sm:max-w-2xl w-full flex flex-col p-0 font-sans h-full overflow-y-auto"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{activeDetailItem.title}</SheetTitle>
            <SheetDescription>{activeDetailItem.summary}</SheetDescription>
          </SheetHeader>

          {/* Sheet Header Banner */}
          <div className="px-6 py-5">
            <div className="flex flex-col gap-4">
              {/* Hierarchy Breadcrumb Pill */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                {moduleObj && <span>{moduleObj.name}</span>}
                {unitObj && (
                  <>
                    <span>›</span>
                    <span className="text-foreground">{unitObj.name}</span>
                  </>
                )}
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  {/* <div
                    className={`p-2.5 rounded-xl border mt-0.5 shrink-0 ${
                      isLesson
                        ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20"
                        : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                    }`}
                  >
                    {isLesson ? <FileTextIcon className="size-5" /> : <AwardIcon className="size-5" />}
                  </div> */}
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-foreground">
                      {activeDetailItem.title}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mt-1">
                      {getStatusBadge(activeDetailItem.status || "Draft")}
                      <span className="flex items-center gap-1">
                        <ClockIcon className="size-3.5" />
                        {isLesson
                          ? `${lesson?.targetMinutes} Mins`
                          : `${exam?.durationMinutes} Mins Exam`}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <UserIcon className="size-3.5" />
                        <strong className="text-foreground">
                          {activeDetailItem.author}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-1 ">
                {exam && currentUser && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => {
                      closeDetail();
                      router.push(`/dashboard/quizzes?quizId=${exam.id}`);
                    }}
                    className="gap-1.5 text-xs h-8 font-semibold"
                  >
                    <PencilIcon className="size-3.5" />
                    Open &amp; Edit Quiz
                  </Button>
                )}
                {/* {isLesson &&
                  (currentUser?.role === "Content Approver" || currentUser?.role === "Super Admin") &&
                  activeDetailItem.status === "Pending Review" && (
                    <Button
                      size="sm"
                      onClick={handleApprove}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 font-semibold text-xs h-8"
                    >
                      <CheckCircle2Icon className="size-3.5" />
                      Approve
                    </Button>
                  )} */}
                {/* Edit & Delete Buttons (Restricted to Super Admin or Creator) */}
                {/* {canEditOrDelete && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setIsEditOpen(true)}
                      className="gap-1.5 text-xs h-8 font-medium"
                    >
                      <PencilIcon className="size-3.5 text-primary" />
                      Edit Details
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setIsDeleteConfirmOpen(true)}
                      className="gap-1.5 text-xs h-8 font-medium text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                    >
                      <Trash2Icon className="size-3.5" />
                      Delete
                    </Button>
                  </>
                )} */}
              </div>
            </div>
          </div>

          {/* Sheet Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-6 space-y-6">
            {/* Summary Callout */}
            {/* <div className="rounded-xl border border-primary/20 bg-linear-to-r from-primary/5 via-card to-card p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5 mb-1.5">
                <SparklesIcon className="size-3.5" />
                Overview & Objectives
              </h4>
              <p className="text-sm text-foreground/90 leading-relaxed">
                {activeDetailItem.summary}
              </p>
            </div> */}

            {/* Lesson Content Section */}
            {lesson && (
              <div className="space-y-6">
                {/* Notes */}
                {lesson.bodyHtml ? (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                      <BookOpenIcon className="size-4 text-primary" />
                      Lesson Media
                    </h3>
                    <div
                      className="prose dark:prose-invert max-w-none text-xs leading-relaxed  rounded-xl space-y-3 font-normal"
                      dangerouslySetInnerHTML={{ __html: lesson.bodyHtml }}
                    />
                  </div>
                ) : (
                  <div className="p-6 rounded-xl border border-dashed text-center text-muted-foreground text-xs">
                    Nothing uploaded yet.
                  </div>
                )}

                {/* Key Takeaways */}
                {lesson.keyTakeaways && lesson.keyTakeaways.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <CheckCircle2Icon className="size-3.5 text-emerald-600" />
                      Key Learning Takeaways
                    </h4>
                    <div className="grid gap-2">
                      {lesson.keyTakeaways.map((point, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2.5 p-3 border border-2 rounded-lg  bg-emerald-500/5 border-emerald-500/20 text-xs text-foreground/90 font-medium"
                        >
                          <span className="size-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] shrink-0 font-bold">
                            {idx + 1}
                          </span>
                          <span className="leading-tight pt-0.5">{point}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Metadata card */}
                <div className="rounded-xl border bg-card p-4 space-y-3 text-xs">
                  <h4 className="font-bold text-foreground uppercase tracking-wider text-[11px]">
                    Lesson Metadata
                  </h4>
                  <div className="grid grid-cols-1 gap-3">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Type:</span>
                      <Badge variant="outline">{lesson.type}</Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Difficulty:</span>
                      <Badge variant="secondary">
                        {lesson.targetDifficulty}
                      </Badge>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Reviewer:</span>
                      <span className="font-medium text-foreground">
                        {lesson.reviewer}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">
                        Last Updated:
                      </span>
                      <span className="text-muted-foreground">
                        {lesson.updatedAt}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Attached Resources */}
                {lesson.resources && lesson.resources.length > 0 && (
                  <div className="rounded-xl border bg-card p-4 space-y-3">
                    <h4 className="font-bold text-foreground text-xs flex items-center justify-between">
                      <span>Attached Resources</span>
                      <span className="text-[10px] text-muted-foreground font-normal">
                        {lesson.resources.length} files
                      </span>
                    </h4>
                    <div className="space-y-2">
                      {lesson.resources.map((res) => (
                        <a
                          key={res.id}
                          href={res.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/40 hover:bg-accent text-xs group transition-colors"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <FileTextIcon className="size-4 text-primary shrink-0" />
                            <span className="truncate font-medium">
                              {res.title}
                            </span>
                          </div>
                          <ExternalLinkIcon className="size-3.5 text-muted-foreground group-hover:text-foreground shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Exam Details Section */}
            {exam && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border bg-card space-y-3">
                  <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
                    <AwardIcon className="size-4 text-rose-600" />
                    Assessment Structure & Marking Scheme
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div className="p-3 rounded-lg bg-muted/40 border text-center">
                      <div className="text-xs text-muted-foreground">Type</div>
                      <div className="font-bold text-foreground text-sm mt-0.5">
                        {exam.type}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/40 border text-center">
                      <div className="text-xs text-muted-foreground">
                        Duration
                      </div>
                      <div className="font-bold text-foreground text-sm mt-0.5">
                        {exam.durationMinutes} mins
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/40 border text-center">
                      <div className="text-xs text-muted-foreground">
                        Total Marks
                      </div>
                      <div className="font-bold text-foreground text-sm mt-0.5">
                        {exam.totalMarks} pts
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/40 border text-center">
                      <div className="text-xs text-muted-foreground">
                        Pass Mark
                      </div>
                      <div className="font-bold text-emerald-600 text-sm mt-0.5">
                        {exam.passingPercentage}%
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          <SheetFooter>
            {/* Open in Full-Page Rich Text Editor */}
            {isLesson && (
              <Button
                size="lg"
                variant="outline"
                onClick={() => {
                  closeDetail();
                  const params = new URLSearchParams();
                  if (unitObj?.id != null)
                    params.set("unitId", String(unitObj.id));
                  if (moduleObj?.id != null)
                    params.set("moduleId", String(moduleObj.id));
                  if (subjectObj?.id != null)
                    params.set("subjectId", String(subjectObj.id));
                  if (gradeObj?.id != null)
                    params.set("gradeId", String(gradeObj.id));
                  const queryStr = params.toString()
                    ? `?${params.toString()}`
                    : "";
                  router.push(
                    `/dashboard/content/lessons/${activeDetailItem.id}${queryStr}`,
                  );
                }}
                className="gap-1.5 text-xs  font-medium"
              >
                <PenLineIcon className="size-3.5 text-primary" />
                Open in Editor
              </Button>
            )}
            {isLesson &&
              (activeDetailItem.status === "Draft" ||
                activeDetailItem.status === "Needs Revision") && (
                <Button
                  size="lg"
                  onClick={handleSubmitReview}
                  variant="default"
                  className="gap-1.5 font-semibold text-xs"
                >
                  <SendIcon className="size-3.5" />
                  Submit
                </Button>
              )}
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Modal */}
      <Dialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
              <Trash2Icon className="size-4" />
              Confirm Permanent Deletion
            </DialogTitle>
            <DialogDescription className="text-xs pt-1.5 leading-relaxed">
              Are you sure you want to delete{" "}
              <strong className="text-foreground">
                &ldquo;{activeDetailItem.title}&rdquo;
              </strong>
              ? This action cannot be undone and will permanently remove it from
              the curriculum hierarchy.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteConfirm}
            >
              Delete Permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Details Modal */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <PencilIcon className="size-4 text-primary" />
                Edit {isLesson ? "Lesson" : "Exam"} Details
              </DialogTitle>
              <DialogDescription className="text-xs">
                Update the title and summary for this item.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-1">
              <div className="space-y-1">
                <Label htmlFor="edit-title" className="text-xs font-semibold">
                  Title
                </Label>
                <Input
                  id="edit-title"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="h-9 text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="edit-summary" className="text-xs font-semibold">
                  Summary / Overview
                </Label>
                <Textarea
                  id="edit-summary"
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  className="min-h-[100px] text-xs leading-relaxed"
                  rows={4}
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="font-semibold">
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
