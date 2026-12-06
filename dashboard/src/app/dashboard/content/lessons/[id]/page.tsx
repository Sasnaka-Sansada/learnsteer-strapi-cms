"use client";

import * as React from "react";
import { useRouter, useSearchParams, useParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeftIcon,
  SaveIcon,
  SendIcon,
  CheckCircle2Icon,
  ClockIcon,
  SparklesIcon,
  SettingsIcon,
  PanelRightOpenIcon,
  FileTextIcon,
  MailIcon,
  PlusIcon,
  Trash2Icon,
  ArrowUpIcon,
  ArrowDownIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  LayersIcon,
  GlobeIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
const BlockNoteEditor = dynamic(
  () => import("@/components/editor/blocknote-editor").then((mod) => mod.BlockNoteEditor),
  { ssr: false }
);
import { useCurriculumStore } from "@/features/curriculum/store";
import { useAuthStore } from "@/features/authentication/store";
import { useUserStore } from "@/features/users/store";
import { LessonFormSchema } from "@/lib/validations/curriculum";
import { CurriculumLesson, LessonContentType } from "@/types/curriculum";
import { ContentStatus, TargetDifficulty, User } from "@/types";

interface SubTopicDraft {
  uid: string;
  id?: number;
  title: string;
  sectionType: "html" | "text" | "tip" | "phase" | "image";
  content: string;
  imageUrl?: string | null;
  collapsed?: boolean;
}

export default function LessonEditorPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const lessonId = params.id as string;
  const isNew = lessonId === "new";

  const {
    grades,
    findLessonById,
    addLesson,
    updateLesson,
    submitLessonForReview,
    publishLesson,
    loadHierarchyFromDb,
  } = useCurriculumStore();
  const { currentUser } = useAuthStore();
  const { users } = useUserStore();

  const canPublish =
    currentUser?.role === "Content Approver" ||
    currentUser?.role === "Administrator" ||
    currentUser?.role === "Developer" ||
    currentUser?.role === "Super Administrator";

  const approvers = users.filter(
    (u) => u.role === "Content Approver" || u.role === "Super Administrator"
  );

  // Editor state
  const [title, setTitle] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [bodyHtml, setBodyHtml] = React.useState("");
  const [type, setType] = React.useState<LessonContentType>("Video");
  const [targetMinutes, setTargetMinutes] = React.useState(45);
  const [targetDifficulty, setTargetDifficulty] =
    React.useState<TargetDifficulty>("Intermediate");
  const [reviewer, setReviewer] = React.useState(
    approvers[0]?.name || ""
  );
  const [authorName, setAuthorName] = React.useState("");
  const canChangeCreator =
    currentUser?.role === "Administrator" ||
    currentUser?.role === "Developer" ||
    currentUser?.role === "Super Administrator";
  const [tagsString, setTagsString] = React.useState("");
  const [status, setStatus] = React.useState<ContentStatus>("Draft");
  const [subTopics, setSubTopics] = React.useState<SubTopicDraft[]>([]);

  // Context IDs (for new lessons or loaded from existing)
  const [unitId, setUnitId] = React.useState(
    searchParams.get("unitId") || ""
  );
  const [moduleId, setModuleId] = React.useState(
    searchParams.get("moduleId") || ""
  );
  const [subjectId, setSubjectId] = React.useState(
    searchParams.get("subjectId") || ""
  );
  const [gradeId, setGradeId] = React.useState(
    searchParams.get("gradeId") || ""
  );

  // UI state
  const [isMetaPanelOpen, setIsMetaPanelOpen] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [hasChanges, setHasChanges] = React.useState(false);
  const [isSuccessOpen, setIsSuccessOpen] = React.useState(false);
  const [isLoaded, setIsLoaded] = React.useState(false);
  const [loadedLesson, setLoadedLesson] =
    React.useState<CurriculumLesson | null>(null);

  // Load hierarchy if not already loaded
  React.useEffect(() => {
    if (grades.length === 0) {
      loadHierarchyFromDb();
    }
  }, [grades.length, loadHierarchyFromDb]);

  // Load existing lesson data
  React.useEffect(() => {
    if (!isNew && grades.length > 0 && !isLoaded) {
      const result = findLessonById(lessonId);
      if (result) {
        const { lesson, gradeId: gId, subjectId: sId, moduleId: mId, unitId: uId } = result;
        setTitle(lesson.title || "");
        setSummary(lesson.summary || "");
        setBodyHtml(lesson.bodyHtml || "");
        setType((lesson.type as LessonContentType) || "Video");
        setTargetMinutes(lesson.targetMinutes || lesson.durationMin || 45);
        setTargetDifficulty(lesson.targetDifficulty || "Intermediate");
        setReviewer(lesson.reviewer || "");
        setAuthorName(lesson.author || lesson.instructor || "");
        setTagsString((lesson.tags || []).join(", "));
        setStatus(lesson.status || "Draft");
        const rawNotes = lesson.notes || [];
        const bodyIdx = (() => {
          const named = rawNotes.findIndex(
            (n) => n.sectionType === "html" && n.title === "Lesson Content"
          );
          return named >= 0
            ? named
            : rawNotes.findIndex((n) => n.sectionType === "html");
        })();
        const mappedSubTopics: SubTopicDraft[] = rawNotes
          .filter((_, idx) => idx !== bodyIdx)
          .map((n, idx) => ({
            uid: `sub-${n.id ?? idx}-${Date.now()}`,
            id: typeof n.id === "number" ? n.id : undefined,
            title: n.title || `Sub-topic ${idx + 1}`,
            sectionType:
              n.sectionType === "tip" ||
              n.sectionType === "phase" ||
              n.sectionType === "text" ||
              n.sectionType === "image"
                ? n.sectionType
                : "html",
            content: n.contentMarkdown || "",
            imageUrl: n.imageUrl || null,
            collapsed: false,
          }));
        setSubTopics(mappedSubTopics);
        setGradeId(String(gId));
        setSubjectId(String(sId));
        setModuleId(String(mId));
        setUnitId(String(uId));
        setLoadedLesson(lesson);
        setIsLoaded(true);
      }
    }
  }, [isNew, grades, lessonId, findLessonById, isLoaded]);

  // Track changes
  React.useEffect(() => {
    if (isLoaded || isNew) {
      setHasChanges(true);
    }
  }, [title, summary, bodyHtml, subTopics, type, targetMinutes, targetDifficulty, reviewer, tagsString]);

  const addSubTopic = () => {
    setSubTopics((prev) => [
      ...prev,
      {
        uid: `sub-new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: `Sub-topic ${prev.length + 1}`,
        sectionType: "html",
        content: "",
        collapsed: false,
      },
    ]);
    setHasChanges(true);
  };

  const updateSubTopic = (uid: string, patch: Partial<SubTopicDraft>) => {
    setSubTopics((prev) =>
      prev.map((s) => (s.uid === uid ? { ...s, ...patch } : s))
    );
    setHasChanges(true);
  };

  const removeSubTopic = (uid: string) => {
    setSubTopics((prev) => prev.filter((s) => s.uid !== uid));
    setHasChanges(true);
  };

  const moveSubTopic = (index: number, dir: -1 | 1) => {
    setSubTopics((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setHasChanges(true);
  };

  const getStatusBadge = (s: string) => {
    switch (s) {
      case "Published":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1 text-[10px]">
            <CheckCircle2Icon className="size-3" />
            Published
          </Badge>
        );
      case "Approved":
        return (
          <Badge className="bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30 gap-1 text-[10px]">
            <CheckCircle2Icon className="size-3" />
            Approved
          </Badge>
        );
      case "Pending Review":
        return (
          <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 gap-1 text-[10px]">
            <ClockIcon className="size-3" />
            Pending Review
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary" className="gap-1 text-[10px]">
            Draft
          </Badge>
        );
    }
  };

  // Save logic
  const handleSave = React.useCallback(
    (saveStatus: "Draft" | "Pending Review" | "Published" = "Draft") => {
      if (!title.trim()) {
        toast.error("Please enter a lesson title");
        return;
      }
      if (!summary.trim()) {
        toast.error("Please enter a lesson summary");
        return;
      }

      setIsSaving(true);

      const tags = tagsString
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const noteSections = subTopics.map((s) => ({
        id: s.id,
        title: s.title.trim() || "Untitled Sub-topic",
        sectionType: s.sectionType,
        content: s.content,
        imageUrl: s.imageUrl ?? null,
      }));

      if (isNew) {
        // Create new lesson
        const authorUser: User = currentUser || {
          id: "author",
          name: "Content Author",
          email: "author@learnsteer.lk",
          role: "Content Creator",
          createdAt: new Date().toISOString().split("T")[0],
          status: "Active",
          lastActive: "—",
        };

        const validation = LessonFormSchema.safeParse({
          gradeId,
          subjectId,
          moduleId,
          unitId,
          title: title.trim(),
          type,
          targetMinutes,
          targetDifficulty,
          status: saveStatus,
          reviewer,
          summary: summary.trim(),
          bodyHtml,
          keyTakeaways: [],
          tags,
        });

        if (!validation.success) {
          const firstError = validation.error.issues[0]?.message;
          toast.error(firstError || "Please fill in all required fields");
          setIsSaving(false);
          return;
        }

        const newLesson = addLesson({ ...validation.data, noteSections }, authorUser);

        setTimeout(() => {
          setIsSaving(false);
          setHasChanges(false);
          if (saveStatus === "Pending Review") {
            setIsSuccessOpen(true);
          } else {
            toast.success(`Draft "${title}" saved successfully!`);
            // Navigate to the new lesson's editor page
            router.replace(
              `/dashboard/content/lessons/${newLesson.id}`
            );
          }
        }, 300);
      } else {
        // Update existing lesson
        updateLesson(lessonId, {
          title: title.trim(),
          summary: summary.trim(),
          bodyHtml,
          noteSections,
          type,
          targetMinutes,
          durationMin: targetMinutes,
          targetDifficulty,
          reviewer,
          ...(canChangeCreator && authorName.trim() ? { author: authorName.trim() } : {}),
          tags,
          status: (saveStatus === "Pending Review" ? "Pending Review" : status) as ContentStatus,
        });

        if (saveStatus === "Published") {
          publishLesson(lessonId);
          setStatus("Published");
        } else if (saveStatus === "Pending Review") {
          submitLessonForReview(lessonId);
        }

        setTimeout(() => {
          setIsSaving(false);
          setHasChanges(false);
          if (saveStatus === "Published") {
            toast.success(`"${title}" published to LearnSteer 2.0!`);
          } else if (saveStatus === "Pending Review") {
            setIsSuccessOpen(true);
          } else {
            toast.success("Lesson saved successfully!");
          }
        }, 300);
      }
    },
    [
      title,
      summary,
      bodyHtml,
      subTopics,
      type,
      targetMinutes,
      targetDifficulty,
      reviewer,
      tagsString,
      isNew,
      lessonId,
      gradeId,
      subjectId,
      moduleId,
      unitId,
      currentUser,
      addLesson,
      updateLesson,
      submitLessonForReview,
      publishLesson,
      router,
    ]
  );

  // Keyboard shortcut: Cmd+S to save
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        handleSave("Draft");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSave]);

  // Find hierarchy breadcrumb
  const gradeObj = grades.find(
    (g) => String(g.id) === String(gradeId)
  );
  const subjectObj = gradeObj?.subjects.find(
    (s) => String(s.id) === String(subjectId)
  );
  const moduleObj = subjectObj?.modules.find(
    (m) => String(m.id) === String(moduleId)
  );
  const unitObj = moduleObj?.units.find(
    (u) => String(u.id) === String(unitId)
  );

  return (
    <>

        {/* Top Action Bar */}
        <div className="sticky top-0 z-30 bg-background/95 backdrop-blur-sm border-b px-4 lg:px-6">
          <div className="flex items-center justify-between h-14 max-w-5xl mx-auto w-full">
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => router.back()}
                title="Go back"
              >
                <ArrowLeftIcon className="size-4" />
              </Button>

              <div className="flex items-center gap-2 min-w-0">
                <FileTextIcon className="size-4 text-primary shrink-0" />
                <span className="text-sm font-semibold truncate max-w-[200px] sm:max-w-[320px]">
                  {title || (isNew ? "New Lesson" : "Untitled Lesson")}
                </span>
                {getStatusBadge(status)}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Unsaved indicator */}
              {hasChanges && (
                <span className="text-[10px] text-amber-600 font-medium hidden sm:block">
                  Unsaved changes
                </span>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5"
                onClick={() => setIsMetaPanelOpen(true)}
              >
                <SettingsIcon className="size-3.5" />
                <span className="hidden sm:inline">Metadata</span>
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-8 text-xs gap-1.5 font-semibold"
                onClick={() => handleSave("Draft")}
                disabled={isSaving}
              >
                <SaveIcon className="size-3.5" />
                {isSaving ? "Saving..." : "Save Draft"}
              </Button>

              <Button
                type="button"
                size="sm"
                className="h-8 text-xs gap-1.5 font-semibold"
                onClick={() => handleSave("Pending Review")}
                disabled={isSaving}
              >
                <SendIcon className="size-3" />
                Submit for Review
              </Button>

              {canPublish && !isNew && (
                <Button
                  type="button"
                  size="sm"
                  className="h-8 text-xs gap-1.5 font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => handleSave("Published")}
                  disabled={isSaving}
                >
                  <GlobeIcon className="size-3.5" />
                  {status === "Published" ? "Republish" : "Publish Live"}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Editor Container */}
        <div className="flex flex-1 flex-col max-w-5xl mx-auto w-full px-4 lg:px-6">
          {/* Breadcrumb */}
          {(gradeObj || isNew) && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground font-medium pt-5 pb-2">
              <span className="px-2 py-0.5 rounded-md bg-muted border font-semibold text-foreground">
                {gradeObj?.name || "Curriculum"}
              </span>
              {subjectObj && (
                <>
                  <span>›</span>
                  <span className="text-primary font-semibold">
                    {subjectObj.name}
                  </span>
                </>
              )}
              {moduleObj && (
                <>
                  <span>›</span>
                  <span>{moduleObj.name}</span>
                </>
              )}
              {unitObj && (
                <>
                  <span>›</span>
                  <span className="text-foreground">{unitObj.name}</span>
                </>
              )}
            </div>
          )}

          {/* Inline Editable Title */}
          <div className="pt-4 pb-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Untitled Lesson"
              className="w-full text-3xl lg:text-4xl font-bold tracking-tight bg-transparent border-none outline-none placeholder:text-muted-foreground/40 text-foreground"
            />
          </div>

          {/* Summary area */}
          <div className="pb-4">
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Write a brief summary or abstract for this lesson..."
              rows={2}
              className="w-full text-sm text-muted-foreground bg-transparent border-none outline-none resize-none placeholder:text-muted-foreground/40 leading-relaxed"
            />
          </div>

          {/* Full-Page BlockNote Editor */}
          <BlockNoteEditor
            key={isLoaded ? `loaded-${lessonId}` : isNew ? "new" : "loading"}
            content={bodyHtml}
            onChange={(html) => {
              setBodyHtml(html);
              setHasChanges(true);
            }}
            placeholder="Start writing your lesson content here. Use the toolbar above for formatting, or just start typing..."
            fullPage
          />

          {/* Sub-topic Notes Bundling Section */}
          <div className="mt-10 pt-8 border-t space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <LayersIcon className="size-4 text-primary" />
                  <h2 className="text-lg font-bold tracking-tight">
                    Sub-topic Notes ({subTopics.length})
                  </h2>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Bundle notes sub-topic by sub-topic inside this lesson. Each sub-topic supports rich text, font sizes, copy-paste, and images.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 text-xs gap-1.5 font-semibold"
                onClick={addSubTopic}
              >
                <PlusIcon className="size-3.5" />
                Add Sub-topic
              </Button>
            </div>

            {subTopics.length === 0 ? (
              <div className="rounded-lg border border-dashed bg-muted/20 p-6 text-center space-y-2">
                <p className="text-sm font-medium text-foreground">
                  No sub-topics added yet
                </p>
                <p className="text-xs text-muted-foreground">
                  Click &ldquo;Add Sub-topic&rdquo; to break this lesson&apos;s notes into structured sub-topics.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-8 text-xs gap-1.5 mt-1"
                  onClick={addSubTopic}
                >
                  <PlusIcon className="size-3.5" />
                  Add First Sub-topic
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {subTopics.map((sub, idx) => (
                  <div
                    key={sub.uid}
                    className="rounded-xl border bg-card shadow-xs overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 bg-muted/40 border-b">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7 shrink-0"
                        onClick={() =>
                          updateSubTopic(sub.uid, { collapsed: !sub.collapsed })
                        }
                        title={sub.collapsed ? "Expand" : "Collapse"}
                      >
                        {sub.collapsed ? (
                          <ChevronRightIcon className="size-4" />
                        ) : (
                          <ChevronDownIcon className="size-4" />
                        )}
                      </Button>

                      <Badge variant="secondary" className="text-[10px] shrink-0">
                        Sub-topic {idx + 1}
                      </Badge>

                      <Input
                        value={sub.title}
                        onChange={(e) =>
                          updateSubTopic(sub.uid, { title: e.target.value })
                        }
                        placeholder="Sub-topic title (e.g. 1.1 Newton's First Law)"
                        className="h-8 text-sm font-semibold flex-1 min-w-[180px] bg-background"
                      />

                      <Select
                        value={sub.sectionType}
                        onValueChange={(val) => {
                          if (val) {
                            updateSubTopic(sub.uid, {
                              sectionType: val as SubTopicDraft["sectionType"],
                            });
                          }
                        }}
                      >
                        <SelectTrigger className="h-8 w-[125px] text-xs bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="html">Rich Note</SelectItem>
                          <SelectItem value="tip">Exam Tip</SelectItem>
                          <SelectItem value="phase">Phase / Step</SelectItem>
                          <SelectItem value="text">Plain Text</SelectItem>
                        </SelectContent>
                      </Select>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          disabled={idx === 0}
                          onClick={() => moveSubTopic(idx, -1)}
                          title="Move up"
                        >
                          <ArrowUpIcon className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          disabled={idx === subTopics.length - 1}
                          onClick={() => moveSubTopic(idx, 1)}
                          title="Move down"
                        >
                          <ArrowDownIcon className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-destructive hover:text-destructive"
                          onClick={() => removeSubTopic(sub.uid)}
                          title="Remove sub-topic"
                        >
                          <Trash2Icon className="size-3.5" />
                        </Button>
                      </div>
                    </div>

                    {!sub.collapsed && (
                      <div className="p-3 bg-background">
                        <BlockNoteEditor
                          key={sub.uid}
                          content={sub.content}
                          onChange={(html) =>
                            updateSubTopic(sub.uid, { content: html })
                          }
                          placeholder="Type or paste sub-topic notes, insert images, format text..."
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bottom padding */}
          <div className="h-24" />
        </div>

        {/* Metadata Side Sheet */}
        <Sheet open={isMetaPanelOpen} onOpenChange={setIsMetaPanelOpen}>
          <SheetContent
            side="right"
            className="sm:max-w-md w-full p-0 flex flex-col"
          >
            <SheetHeader className="p-6 pb-4 border-b">
              <div className="flex items-center gap-2">
                <SettingsIcon className="size-4 text-primary" />
                <SheetTitle className="text-base">Lesson Metadata</SheetTitle>
              </div>
              <SheetDescription className="text-xs">
                Configure lesson properties, difficulty, and reviewer assignment.
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Lesson Type */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Content Format</Label>
                <Select
                  value={type}
                  onValueChange={(val) => {
                    if (val) setType(val as LessonContentType);
                  }}
                >
                  <SelectTrigger className="w-full text-xs">
                    <SelectValue placeholder="Select format" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Video">Video</SelectItem>
                    <SelectItem value="Interactive Course">
                      Interactive Course
                    </SelectItem>
                    <SelectItem value="Technical Guide">
                      Technical Guide
                    </SelectItem>
                    <SelectItem value="Coding Lab">Coding Lab</SelectItem>
                    <SelectItem value="Assessment Quiz">
                      Assessment Quiz
                    </SelectItem>
                    <SelectItem value="Narrative Chapter">
                      Narrative Chapter
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Difficulty */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Target Difficulty</Label>
                <Select
                  value={targetDifficulty}
                  onValueChange={(val) => {
                    if (val)
                      setTargetDifficulty(val as TargetDifficulty);
                  }}
                >
                  <SelectTrigger className="w-full text-xs">
                    <SelectValue placeholder="Select difficulty" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Beginner">Beginner</SelectItem>
                    <SelectItem value="Intermediate">Intermediate</SelectItem>
                    <SelectItem value="Advanced">Advanced</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Duration */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">
                  Estimated Duration (mins)
                </Label>
                <Input
                  type="number"
                  min="1"
                  value={targetMinutes}
                  onChange={(e) => setTargetMinutes(Number(e.target.value))}
                  className="text-xs"
                />
              </div>

              {/* Reviewer */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Designated Reviewer</Label>
                <Select
                  value={reviewer}
                  onValueChange={(val) => {
                    if (val) setReviewer(val);
                  }}
                >
                  <SelectTrigger className="w-full text-xs">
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

              {/* Tags */}
              {canChangeCreator && !isNew && (
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Creator Name{" "}
                    <span className="text-[10px] font-normal text-muted-foreground">
                      (Admin / Dev / Super Admin)
                    </span>
                  </Label>
                  <Input
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Enter lesson creator's name..."
                    className="text-xs"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Tags (comma-separated)</Label>
                <Input
                  value={tagsString}
                  onChange={(e) => setTagsString(e.target.value)}
                  placeholder="e.g. Mechanics, Dynamics, Physics"
                  className="text-xs"
                />
              </div>

              {/* Info section */}
              {loadedLesson && (
                <div className="rounded-lg border bg-muted/30 p-3 space-y-2 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Author</span>
                    <span className="font-medium text-foreground">
                      {loadedLesson.author || loadedLesson.instructor}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Created</span>
                    <span>{loadedLesson.createdAt}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Last Updated</span>
                    <span>{loadedLesson.updatedAt}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Views</span>
                    <span>{loadedLesson.viewsCount || 0}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Sheet Footer */}
            <div className="p-4 border-t">
              <Button
                className="w-full font-semibold text-xs"
                size="sm"
                onClick={() => {
                  setIsMetaPanelOpen(false);
                  setHasChanges(true);
                }}
              >
                Done
              </Button>
            </div>
          </SheetContent>
        </Sheet>

        {/* Success Modal */}
        <Dialog open={isSuccessOpen} onOpenChange={setIsSuccessOpen}>
          <DialogContent className="sm:max-w-md text-center">
            <div className="mx-auto size-14 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mb-1 shrink-0">
              <CheckCircle2Icon className="size-8" />
            </div>

            <DialogHeader className="text-center">
              <DialogTitle className="text-xl font-bold text-foreground">
                Lesson Submitted for Review!
              </DialogTitle>
              <DialogDescription className="text-sm text-foreground/80 font-medium mt-2">
                Your lesson is under review. You will be notified by email.
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-lg bg-muted/60 p-3.5 text-left text-xs space-y-1.5 my-2 border overflow-hidden">
              <div className="font-semibold text-foreground truncate" title={title}>
                {title}
              </div>
              <div className="text-muted-foreground flex items-center justify-between gap-2">
                <span className="truncate">Type: {type}</span>
                <Badge variant="outline" className="text-[10px] shrink-0">
                  {targetDifficulty}
                </Badge>
              </div>
              {reviewer && (
                <div className="flex items-center gap-1.5 text-primary text-[11px] font-medium pt-1 min-w-0">
                  <MailIcon className="size-3.5 shrink-0" />
                  <span className="truncate" title={`Notification sent to ${reviewer}`}>Notification sent to {reviewer}</span>
                </div>
              )}
            </div>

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
                Back to Content Library
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
  );
}
