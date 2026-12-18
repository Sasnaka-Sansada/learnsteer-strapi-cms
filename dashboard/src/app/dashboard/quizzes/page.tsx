"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  PlusIcon,
  Trash2Icon,
  SaveIcon,
  CheckCircle2Icon,
  CircleIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  ClipboardListIcon,
  ClockIcon,
  BookOpenIcon,
  Loader2Icon,
  GlobeIcon,
  EyeOffIcon,
  ImageIcon,
  XIcon,
  FileTextIcon,
  SparklesIcon,
} from "lucide-react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getQuizzesSummaryAction,
  getQuizByIdAction,
  createQuizAction,
  updateQuizAction,
  deleteQuizAction,
  requestUnpublishQuizAction,
  resolveUnpublishQuizAction,
  setQuizHiddenAction,
  type QuizItem,
} from "@/actions/quizzes";
import { useCurriculumStore } from "@/features/curriculum/store";
import { useAuthStore } from "@/features/authentication/store";
import { UploadButton } from "@/lib/uploads";
import {
  FormattedTextarea,
  FormattedInput,
} from "@/components/quizzes/markdown-format-field";

interface OptionDraft {
  id?: number;
  uid: string;
  text: string;
  imageUrl?: string | null;
  isCorrect: boolean;
}

interface QuestionDraft {
  id?: number;
  uid: string;
  type: "mcq" | "essay" | "short_answer";
  text: string;
  imageUrl?: string | null;
  explanation: string;
  wiwaranaImageUrl?: string | null;
  points: number;
  options: OptionDraft[];
}

const makeUid = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function newMcqQuestion(optionCount: 4 | 5 = 4): QuestionDraft {
  return {
    uid: makeUid("q"),
    type: "mcq",
    text: "",
    imageUrl: null,
    explanation: "",
    wiwaranaImageUrl: null,
    points: 1,
    options: Array.from({ length: optionCount }, (_, idx) => ({
      uid: makeUid("opt"),
      text: "",
      isCorrect: idx === 0,
    })),
  };
}

export default function QuizzesPage() {
  const { grades, loadHierarchyFromDb } = useCurriculumStore();
  const { currentUser } = useAuthStore();

  const canApprove =
    currentUser?.role === "Content Approver" ||
    currentUser?.role === "Administrator" ||
    currentUser?.role === "Developer" ||
    currentUser?.role === "Super Administrator";

  const canChangeCreator =
    currentUser?.role === "Administrator" ||
    currentUser?.role === "Developer" ||
    currentUser?.role === "Super Administrator";

  const isSuperAdmin = currentUser?.role === "Super Administrator";

  const [quizzes, setQuizzes] = React.useState<QuizItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [activeQuizDetail, setActiveQuizDetail] = React.useState<QuizItem | null>(null);
  const [loadingDetail, setLoadingDetail] = React.useState(false);
  const detailCacheRef = React.useRef<Map<number, QuizItem>>(new Map());

  // Active editor state
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [authorName, setAuthorName] = React.useState("");
  const [wiwarana, setWiwarana] = React.useState("");
  const [wiwaranaUrl, setWiwaranaUrl] = React.useState<string | null>(null);
  const [durationMin, setDurationMin] = React.useState(30);
  const [targetDifficulty, setTargetDifficulty] = React.useState<"Beginner" | "Intermediate" | "Advanced">("Intermediate");
  const [isMock, setIsMock] = React.useState(false);
  const [unitId, setUnitId] = React.useState<string>("");
  const [questions, setQuestions] = React.useState<QuestionDraft[]>([]);
  const [defaultOptionCount, setDefaultOptionCount] = React.useState<4 | 5>(4);
  const [saving, setSaving] = React.useState(false);

  // New quiz dialog state
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newSummary, setNewSummary] = React.useState("");
  const [newWiwarana, setNewWiwarana] = React.useState("");
  const [newWiwaranaUrl, setNewWiwaranaUrl] = React.useState<string | null>(null);
  const [newUnitId, setNewUnitId] = React.useState("");
  const [newDuration, setNewDuration] = React.useState(30);
  const [newType, setNewType] = React.useState("Quiz");
  const [newLevel, setNewLevel] = React.useState<"Beginner" | "Intermediate" | "Advanced">("Intermediate");
  const [newOptionCount, setNewOptionCount] = React.useState<4 | 5>(4);
  const [creating, setCreating] = React.useState(false);

  // Flatten units with subject names for selection dropdowns
  const allUnits = React.useMemo(() => {
    const list: Array<{ id: number; name: string; subjectId: number; subjectName: string }> = [];
    for (const g of grades) {
      for (const s of g.subjects) {
        for (const m of s.modules) {
          for (const u of m.units) {
            const numId = Number(u.id);
            const numSubId = Number(s.id);
            if (Number.isInteger(numId)) {
              list.push({
                id: numId,
                name: u.name,
                subjectId: numSubId,
                subjectName: s.name,
              });
            }
          }
        }
      }
    }
    return list;
  }, [grades]);

  const unitLabel = React.useCallback(
    (uId: number | null) => {
      if (!uId) return "Unassigned";
      const match = allUnits.find((u) => u.id === uId);
      return match ? `${match.subjectName} › ${match.name}` : `Unit #${uId}`;
    },
    [allUnits]
  );

  const loadQuizzes = React.useCallback(async (selectId?: number, clearCacheId?: number) => {
    setLoading(true);
    if (clearCacheId !== undefined) {
      detailCacheRef.current.delete(clearCacheId);
    }
    const res = await getQuizzesSummaryAction();
    if (res.success && res.data) {
      setQuizzes(res.data);
      if (selectId !== undefined) {
        setSelectedId(selectId);
      } else if (res.data.length > 0) {
        setSelectedId((prev) =>
          prev && res.data!.some((q) => q.id === prev) ? prev : res.data![0].id
        );
      } else {
        setSelectedId(null);
        setActiveQuizDetail(null);
      }
    } else {
      toast.error(res.error || "Failed to load quizzes");
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    if (grades.length === 0) loadHierarchyFromDb();
    let initialQuizId: number | undefined;
    if (typeof window !== "undefined") {
      const qParam = new URLSearchParams(window.location.search).get("quizId");
      const parsed = qParam ? Number(qParam) : NaN;
      if (Number.isInteger(parsed) && parsed > 0) initialQuizId = parsed;
    }
    loadQuizzes(initialQuizId);
  }, [grades.length, loadHierarchyFromDb, loadQuizzes]);

  const activeQuizSummary = React.useMemo(
    () => quizzes.find((q) => q.id === selectedId) || null,
    [quizzes, selectedId]
  );

  // Lazy-load full quiz (with questions & options) only when clicked
  React.useEffect(() => {
    if (!selectedId) {
      setActiveQuizDetail(null);
      return;
    }
    const cached = detailCacheRef.current.get(selectedId);
    if (cached) {
      setActiveQuizDetail(cached);
      setLoadingDetail(false);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    getQuizByIdAction(selectedId).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) {
        detailCacheRef.current.set(selectedId, res.data);
        setActiveQuizDetail(res.data);
      } else {
        toast.error(res.error || "Failed to load quiz details");
      }
      setLoadingDetail(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId, quizzes]);

  const activeQuiz = activeQuizDetail?.id === selectedId ? activeQuizDetail : activeQuizSummary;

  // Populate editor when full quiz detail loads
  React.useEffect(() => {
    if (!activeQuizDetail || activeQuizDetail.id !== selectedId) return;
    setTitle(activeQuizDetail.title || "");
    setDescription(activeQuizDetail.description || "");
    setAuthorName(activeQuizDetail.authorName || "");
    setWiwarana(activeQuizDetail.wiwarana || "");
    setWiwaranaUrl(activeQuizDetail.wiwaranaUrl || null);
    setDurationMin(activeQuizDetail.durationMin || 30);
    setTargetDifficulty(activeQuizDetail.targetDifficulty || "Intermediate");
    setIsMock(!!activeQuizDetail.isMock);
    setUnitId(activeQuizDetail.unitId ? String(activeQuizDetail.unitId) : "");
    setQuestions(
      (activeQuizDetail.questions || []).map((q) => ({
        id: q.id,
        uid: makeUid(`q-${q.id ?? "x"}`),
        type: q.type || "mcq",
        text: q.textMarkdown || "",
        imageUrl: q.imageUrl || null,
        explanation: q.explanation || "",
        wiwaranaImageUrl: q.wiwaranaImageUrl || null,
        points: q.points ?? 1,
        options: (q.options || []).map((o) => ({
          id: o.id,
          uid: makeUid(`opt-${o.id ?? "x"}`),
          text: o.text || "",
          imageUrl: o.imageUrl || null,
          isCorrect: !!o.isCorrect,
        })),
      }))
    );
  }, [activeQuizDetail, selectedId]);

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      toast.error("Please enter a quiz title");
      return;
    }
    setCreating(true);
    const chosenUnit = allUnits.find((u) => String(u.id) === newUnitId);
    const res = await createQuizAction({
      title: newTitle.trim(),
      summary: newSummary.trim(),
      wiwarana: newWiwarana.trim(),
      wiwaranaUrl: newWiwaranaUrl,
      unitId: chosenUnit?.id,
      subjectId: chosenUnit?.subjectId,
      durationMinutes: Number(newDuration) || 30,
      targetDifficulty: newLevel,
      type: newType,
      status: "Draft",
    });
    setCreating(false);
    if (res.success && res.data) {
      toast.success(`Quiz "${newTitle.trim()}" created`);
      setIsCreateOpen(false);
      setNewTitle("");
      setNewSummary("");
      setNewWiwarana("");
      setNewWiwaranaUrl(null);
      setNewUnitId("");
      setNewDuration(30);
      setDefaultOptionCount(newOptionCount);
      await loadQuizzes(res.data.id);
    } else {
      toast.error(res.error || "Failed to create quiz");
    }
  };

  const handleSaveQuiz = async (publishToggle?: boolean) => {
    if (!activeQuiz) return;
    if (!title.trim()) {
      toast.error("Quiz title is required");
      return;
    }

    // Client-side validation for questions
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        toast.error(`Question ${i + 1} needs question text`);
        return;
      }
      if (q.type === "mcq") {
        const filled = q.options.filter((o) => o.text.trim() || o.imageUrl);
        if (filled.length < 2) {
          toast.error(`Question ${i + 1} needs at least 2 answer options`);
          return;
        }
        if (!filled.some((o) => o.isCorrect)) {
          toast.error(`Question ${i + 1} needs a correct answer selected`);
          return;
        }
      }
    }

    setSaving(true);
    const res = await updateQuizAction(activeQuiz.id, {
      title: title.trim(),
      description: description.trim(),
      ...(canChangeCreator && authorName.trim() ? { authorName: authorName.trim() } : {}),
      wiwarana: wiwarana.trim(),
      wiwaranaUrl: wiwaranaUrl || null,
      durationMin: Number(durationMin) || 0,
      targetDifficulty,
      isMock,
      unitId: unitId ? Number(unitId) : null,
      ...(publishToggle !== undefined ? { publish: publishToggle } : {}),
      questions: questions.map((q) => ({
        type: q.type,
        text: q.text.trim(),
        explanation: q.explanation.trim(),
        imageUrl: q.imageUrl || null,
        wiwaranaImageUrl: q.wiwaranaImageUrl || null,
        points: Number(q.points) || 1,
        options:
          q.type === "mcq"
            ? q.options
                .filter((o) => o.text.trim() || o.imageUrl)
                .map((o) => ({
                  text: o.text.trim(),
                  imageUrl: o.imageUrl || null,
                  isCorrect: o.isCorrect,
                }))
            : [],
      })),
    });
    setSaving(false);

    if (res.success) {
      toast.success(
        publishToggle === true
          ? "Quiz published!"
          : publishToggle === false
            ? "Quiz unpublished"
            : "Quiz saved successfully!"
      );
      await loadQuizzes(activeQuiz.id, activeQuiz.id);
    } else {
      toast.error(res.error || "Failed to save quiz");
    }
  };

  const handleRequestUnpublishQuiz = async () => {
    if (!activeQuiz) return;
    setSaving(true);
    const res = await requestUnpublishQuizAction(activeQuiz.id);
    setSaving(false);
    if (res.success) {
      toast.success("Unpublish request submitted for Super Admin / Admin / Developer approval.");
      await loadQuizzes(activeQuiz.id, activeQuiz.id);
    } else {
      toast.error(res.error || "Failed to request unpublish");
    }
  };

  const handleResolveUnpublishQuiz = async (approve: boolean) => {
    if (!activeQuiz) return;
    setSaving(true);
    const res = await resolveUnpublishQuizAction(activeQuiz.id, approve);
    setSaving(false);
    if (res.success) {
      toast.success(approve ? "Quiz unpublished." : "Unpublish request dismissed; quiz remains live.");
      await loadQuizzes(activeQuiz.id, activeQuiz.id);
    } else {
      toast.error(res.error || "Failed to process unpublish request");
    }
  };

  const handleDeleteQuiz = async (id: number, quizTitle: string) => {
    if (!confirm(`Delete quiz "${quizTitle}"? This cannot be undone.`)) return;
    const res = await deleteQuizAction(id);
    if (res.success) {
      toast.success("Quiz deleted");
      await loadQuizzes(undefined, id);
    } else {
      toast.error(res.error || "Failed to delete quiz");
    }
  };

  const handleToggleHiddenQuiz = async (hidden: boolean) => {
    if (!activeQuiz) return;
    setSaving(true);
    const res = await setQuizHiddenAction(activeQuiz.id, hidden);
    setSaving(false);
    if (res.success) {
      toast.success(hidden ? "Quiz hidden." : "Quiz unhidden.");
      await loadQuizzes(activeQuiz.id, activeQuiz.id);
    } else {
      toast.error(res.error || "Failed to update hidden status");
    }
  };

  // Question helpers
  const updateQuestion = (uid: string, patch: Partial<QuestionDraft>) => {
    setQuestions((prev) =>
      prev.map((q) => (q.uid === uid ? { ...q, ...patch } : q))
    );
  };

  const removeQuestion = (uid: string) => {
    setQuestions((prev) => prev.filter((q) => q.uid !== uid));
  };

  const moveQuestion = (index: number, dir: -1 | 1) => {
    setQuestions((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const addOption = (qUid: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.uid === qUid
          ? {
              ...q,
              options: [
                ...q.options,
                { uid: makeUid("opt"), text: "", isCorrect: false },
              ],
            }
          : q
      )
    );
  };

  const updateOption = (
    qUid: string,
    optUid: string,
    patch: Partial<OptionDraft>
  ) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.uid !== qUid) return q;
        return {
          ...q,
          options: q.options.map((o) => {
            if (patch.isCorrect) {
              return o.uid === optUid
                ? { ...o, ...patch, isCorrect: true }
                : { ...o, isCorrect: false };
            }
            return o.uid === optUid ? { ...o, ...patch } : o;
          }),
        };
      })
    );
  };

  const removeOption = (qUid: string, optUid: string) => {
    setQuestions((prev) =>
      prev.map((q) =>
        q.uid === qUid
          ? { ...q, options: q.options.filter((o) => o.uid !== optUid) }
          : q
      )
    );
  };

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 lg:p-6 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <ClipboardListIcon className="size-6 text-primary" />
            Quizzes &amp; Assessments
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Create quizzes, add MCQ / short-answer / essay questions, attach diagrams, and publish to students.
          </p>
        </div>

        <Button
          size="sm"
          className="gap-1.5 font-semibold"
          onClick={() => setIsCreateOpen(true)}
        >
          <PlusIcon className="size-4" />
          New Quiz
        </Button>
      </div>

      {/* Simple Quizzes Dashboard */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Total Quizzes
            </p>
            <p className="text-2xl font-bold mt-0.5">{quizzes.length}</p>
          </div>
          <div className="size-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <ClipboardListIcon className="size-4" />
          </div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Published Live
            </p>
            <p className="text-2xl font-bold mt-0.5 text-emerald-600 dark:text-emerald-400">
              {quizzes.filter((q) => q.isVisible).length}
            </p>
          </div>
          <div className="size-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <GlobeIcon className="size-4" />
          </div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Draft Quizzes
            </p>
            <p className="text-2xl font-bold mt-0.5 text-amber-600 dark:text-amber-400">
              {quizzes.filter((q) => !q.isVisible).length}
            </p>
          </div>
          <div className="size-9 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <EyeOffIcon className="size-4" />
          </div>
        </div>
        <div className="rounded-xl border bg-card p-4 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Total Questions
            </p>
            <p className="text-2xl font-bold mt-0.5">
              {quizzes.reduce((sum, q) => sum + (q.questionCount ?? q.questions?.length ?? 0), 0)}
            </p>
          </div>
          <div className="size-9 rounded-lg bg-violet-500/10 text-violet-600 flex items-center justify-center">
            <SparklesIcon className="size-4" />
          </div>
        </div>
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Quiz List */}
        <div className="lg:col-span-4 rounded-xl border bg-card overflow-hidden">
          <div className="px-4 py-3 border-b bg-muted/40 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              All Quizzes ({quizzes.length})
            </span>
          </div>

          {loading ? (
            <div className="p-8 flex items-center justify-center text-muted-foreground text-xs gap-2">
              <Loader2Icon className="size-4 animate-spin" />
              Loading quizzes...
            </div>
          ) : quizzes.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium">No quizzes yet</p>
              <p className="text-xs text-muted-foreground">
                Click &ldquo;New Quiz&rdquo; to create your first quiz.
              </p>
            </div>
          ) : (
            <div className="divide-y max-h-[75vh] overflow-y-auto">
              {(canChangeCreator ? quizzes : quizzes.filter((q) => !q.isHidden)).map((q) => {
                const selected = q.id === selectedId;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setSelectedId(q.id)}
                    className={`w-full text-left px-4 py-3 transition-colors hover:bg-muted/50 ${
                      selected ? "bg-primary/5 border-l-2 border-l-primary" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Badge
                          variant="outline"
                          title={`Quiz DB ID: ${q.id}${q.legacyId ? ` • Synced Student DB ID: ${q.legacyId}` : ""}`}
                          className="text-[10px] font-mono px-1.5 py-0 shrink-0 text-muted-foreground"
                        >
                          #{q.id}
                        </Badge>
                        <span className="font-semibold text-sm line-clamp-1">
                          {q.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {(q.hasWiwarana ||
                          q.wiwarana ||
                          q.wiwaranaUrl ||
                          q.questions?.some((qq) => qq.explanation || qq.wiwaranaImageUrl)) && (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          >
                            Wiwarana
                          </Badge>
                        )}
                        {q.isHidden && (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-muted-foreground/40 bg-muted text-muted-foreground"
                          >
                            Hidden
                          </Badge>
                        )}
                        {q.unpublishRequested && (
                          <Badge
                            variant="outline"
                            title={q.unpublishRequestedBy ? `Requested by ${q.unpublishRequestedBy}` : "Unpublish requested"}
                            className="text-[10px] border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                          >
                            Unpublish Req
                          </Badge>
                        )}
                        <Badge
                          variant={q.isVisible ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {q.isVisible ? "Published" : "Draft"}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <BookOpenIcon className="size-3" />
                        {unitLabel(q.unitId)}
                      </span>
                      <span>•</span>
                      <span>{q.questionCount ?? q.questions?.length ?? 0} Qs</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="size-3" />
                        {q.durationMin || 0}m
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mt-1 text-[11px] text-muted-foreground/80">
                      <span>By {q.authorName || "CMS Staff"}</span>
                      {q.updatedAt && (
                        <span>
                          Updated{" "}
                          {new Date(q.updatedAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Quiz Editor & Question Builder */}
        <div className="lg:col-span-8 space-y-4">
          {!activeQuiz ? (
            <div className="rounded-xl border border-dashed bg-muted/20 p-12 text-center space-y-2">
              <ClipboardListIcon className="size-8 text-muted-foreground mx-auto" />
              <p className="text-sm font-medium">Select a quiz or create a new one</p>
              <p className="text-xs text-muted-foreground">
                You can add multiple-choice, short answer, and essay questions here.
              </p>
            </div>
          ) : loadingDetail ? (
            <div className="rounded-xl border bg-card p-12 flex items-center justify-center text-muted-foreground text-xs gap-2">
              <Loader2Icon className="size-4 animate-spin" />
              Loading quiz #{activeQuiz.id} questions &amp; options...
            </div>
          ) : (
            <>
              {/* Quiz Settings Card */}
              <div className="rounded-xl border bg-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={activeQuiz.isVisible ? "default" : "secondary"}>
                      {activeQuiz.isVisible ? "Published" : "Draft"}
                    </Badge>
                    <Badge
                      variant="outline"
                      title={`Quiz DB ID: ${activeQuiz.id}`}
                      className="text-[11px] font-mono bg-muted/50"
                    >
                      Quiz ID: #{activeQuiz.id}
                    </Badge>
                    {activeQuiz.legacyId && activeQuiz.legacyId !== activeQuiz.id && (
                      <Badge
                        variant="outline"
                        title="Synced Student DB Quiz ID"
                        className="text-[11px] font-mono text-muted-foreground"
                      >
                        Sync #{activeQuiz.legacyId}
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {questions.length} question{questions.length === 1 ? "" : "s"}
                    </span>
                    <span className="text-xs text-muted-foreground">•</span>
                    <span className="text-xs font-medium text-foreground">
                      Creator: {activeQuiz.authorName || "CMS Staff"}
                    </span>
                    {activeQuiz.createdAt && (
                      <>
                        <span className="text-xs text-muted-foreground">•</span>
                        <span className="text-xs text-muted-foreground">
                          Created{" "}
                          {new Date(activeQuiz.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-8 text-xs gap-1.5 font-semibold"
                      disabled={saving}
                      onClick={() => handleSaveQuiz()}
                    >
                      {saving ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <SaveIcon className="size-3.5" />
                      )}
                      Save Quiz
                    </Button>

                    {canApprove && !activeQuiz.isVisible && (
                      <Button
                        type="button"
                        size="sm"
                        variant="default"
                        className="h-8 text-xs gap-1.5 font-semibold"
                        disabled={saving}
                        onClick={() => handleSaveQuiz(true)}
                      >
                        <GlobeIcon className="size-3.5" />
                        Publish
                      </Button>
                    )}

                    {canChangeCreator && !activeQuiz.isVisible && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1.5 font-semibold"
                        disabled={saving}
                        onClick={() => handleToggleHiddenQuiz(!activeQuiz.isHidden)}
                      >
                        <EyeOffIcon className="size-3.5" />
                        {activeQuiz.isHidden ? "Unhide" : "Hide"}
                      </Button>
                    )}

                    {activeQuiz.isVisible && canChangeCreator && activeQuiz.unpublishRequested && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          className="h-8 text-xs gap-1.5 font-semibold"
                          disabled={saving}
                          onClick={() => handleResolveUnpublishQuiz(true)}
                        >
                          <EyeOffIcon className="size-3.5" />
                          Approve Unpublish
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs font-semibold"
                          disabled={saving}
                          onClick={() => handleResolveUnpublishQuiz(false)}
                        >
                          Keep Live
                        </Button>
                      </>
                    )}

                    {activeQuiz.isVisible && canChangeCreator && !activeQuiz.unpublishRequested && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1.5 font-semibold"
                        disabled={saving}
                        onClick={() => handleSaveQuiz(false)}
                      >
                        <EyeOffIcon className="size-3.5" />
                        Unpublish
                      </Button>
                    )}

                    {activeQuiz.isVisible && !canChangeCreator && (
                      activeQuiz.unpublishRequested ? (
                        <Badge
                          variant="outline"
                          className="h-8 px-2.5 text-xs border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                        >
                          Unpublish Pending Approval
                        </Badge>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1.5 font-semibold border-rose-500/40 text-rose-700 hover:bg-rose-500/10 dark:text-rose-300"
                          disabled={saving}
                          onClick={handleRequestUnpublishQuiz}
                        >
                          <EyeOffIcon className="size-3.5" />
                          Request Unpublish
                        </Button>
                      )
                    )}
                    {canChangeCreator && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs text-destructive hover:text-destructive"
                        title="Delete Quiz (Admin / Developer / Super Admin)"
                        onClick={() => handleDeleteQuiz(activeQuiz.id, activeQuiz.title)}
                      >
                        <Trash2Icon className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5 md:col-span-2">
                    <Label className="text-xs font-semibold">Quiz Title</Label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Kinematics Unit Mastery Quiz"
                    />
                  </div>

                  {canChangeCreator && (
                    <div className="space-y-1.5 md:col-span-2">
                      <Label className="text-xs font-semibold">
                        Creator Name <span className="text-[10px] font-normal text-muted-foreground">(Admin / Developer / Super Admin only)</span>
                      </Label>
                      <Input
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder="Enter quiz creator's name..."
                        className="text-xs"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Subject / Unit</Label>
                    <Select
                      value={unitId || "none"}
                      onValueChange={(val) =>
                        setUnitId(val === "none" || !val ? "" : val)
                      }
                    >
                      <SelectTrigger className="w-full text-xs">
                        <SelectValue placeholder="Assign to a unit" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Unassigned</SelectItem>
                        {allUnits.map((u) => (
                          <SelectItem key={u.id} value={String(u.id)}>
                            {u.subjectName} › {u.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Level</Label>
                    <Select
                      value={targetDifficulty}
                      onValueChange={(val) => {
                        if (val === "Beginner" || val === "Intermediate" || val === "Advanced") {
                          setTargetDifficulty(val);
                        }
                      }}
                    >
                      <SelectTrigger className="w-full text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Beginner">Beginner</SelectItem>
                        <SelectItem value="Intermediate">Intermediate</SelectItem>
                        <SelectItem value="Advanced">Advanced</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Duration (mins)</Label>
                      <Input
                        type="number"
                        min={1}
                        value={durationMin}
                        onChange={(e) => setDurationMin(Number(e.target.value))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Format</Label>
                      <Select
                        value={isMock ? "mock" : "quiz"}
                        onValueChange={(v) => setIsMock(v === "mock")}
                      >
                        <SelectTrigger className="w-full text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="quiz">Quick Quiz</SelectItem>
                          <SelectItem value="mock">Mock Exam</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1.5 md:col-span-2">
                    <Label className="text-xs font-semibold">Description / Instructions</Label>
                    <Textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional instructions or syllabus coverage..."
                      className="text-xs"
                    />
                  </div>

                  {/* Quiz-level Wiwarana */}
                  <div className="space-y-3 md:col-span-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label className="text-xs font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                        <SparklesIcon className="size-3.5" />
                        Quiz Wiwarana (විවරණ / Overall Review &amp; Marking Guide)
                      </Label>
                      {wiwaranaUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 text-[11px] text-destructive"
                          onClick={() => setWiwaranaUrl(null)}
                        >
                          <XIcon className="size-3 mr-1" />
                          Remove file
                        </Button>
                      )}
                    </div>

                    <FormattedTextarea
                      rows={3}
                      value={wiwarana}
                      onChange={setWiwarana}
                      placeholder="Write overall Wiwarana notes, key formulas, or marking summary for this quiz..."
                      className="text-xs bg-background"
                    />

                    {wiwaranaUrl ? (
                      wiwaranaUrl.toLowerCase().includes(".pdf") ? (
                        <a
                          href={wiwaranaUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-xs font-medium text-primary hover:underline"
                        >
                          <FileTextIcon className="size-4" />
                          View Uploaded Wiwarana PDF
                        </a>
                      ) : (
                        <img
                          src={wiwaranaUrl}
                          alt="Quiz Wiwarana"
                          className="max-h-48 rounded-lg border object-contain bg-background"
                        />
                      )
                    ) : (
                      <UploadButton
                        accept="application/pdf,image/png,image/jpeg,image/webp"
                        label="Upload Wiwarana PDF / Image"
                        onClientUploadComplete={(res) => {
                          if (res[0]?.url) {
                            setWiwaranaUrl(res[0].url);
                            toast.success("Wiwarana file uploaded");
                          }
                        }}
                        onUploadError={(err) =>
                          toast.error(err.message || "Upload failed")
                        }
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Questions Builder */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold">
                    Questions ({questions.length})
                  </h2>
                  <div className="flex items-center gap-2">
                    <Select
                      value={String(defaultOptionCount)}
                      onValueChange={(val) => {
                        if (val === "4" || val === "5") {
                          setDefaultOptionCount(Number(val) as 4 | 5);
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 w-[145px] text-xs bg-background">
                        <SelectValue placeholder="MCQ Options" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="4">4 Options (A–D)</SelectItem>
                        <SelectItem value="5">5 Options (A–E)</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1.5 font-semibold"
                      onClick={() =>
                        setQuestions((prev) => [...prev, newMcqQuestion(defaultOptionCount)])
                      }
                    >
                      <PlusIcon className="size-3.5" />
                      Add Question
                    </Button>
                  </div>
                </div>

                {questions.length === 0 ? (
                  <div className="rounded-xl border border-dashed bg-muted/20 p-8 text-center space-y-2">
                    <p className="text-sm font-medium">No questions in this quiz yet</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-8 text-xs gap-1.5"
                      onClick={() => setQuestions([newMcqQuestion(defaultOptionCount)])}
                    >
                      <PlusIcon className="size-3.5" />
                      Add First Question
                    </Button>
                  </div>
                ) : (
                  questions.map((q, idx) => (
                    <div
                      key={q.uid}
                      className="rounded-xl border bg-card overflow-hidden"
                    >
                      {/* Question Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-muted/40 border-b">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-[10px]">
                            Q{idx + 1}
                          </Badge>
                          <Badge
                            variant="outline"
                            title={q.id ? `Question DB ID: ${q.id} (order_index: ${idx})` : "Will be assigned on save"}
                            className="text-[10px] font-mono text-muted-foreground bg-background"
                          >
                            {q.id ? `QID #${q.id}` : "QID: Unsaved"}
                          </Badge>
                          <Select
                            value={q.type}
                            onValueChange={(val) => {
                              if (!val) return;
                              const nextType = val as QuestionDraft["type"];
                              updateQuestion(q.uid, {
                                type: nextType,
                                options:
                                  nextType === "mcq" && q.options.length === 0
                                    ? newMcqQuestion(defaultOptionCount).options
                                    : q.options,
                              });
                            }}
                          >
                            <SelectTrigger className="h-7 w-[140px] text-xs bg-background">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="mcq">Multiple Choice</SelectItem>
                              <SelectItem value="short_answer">Short Answer</SelectItem>
                              <SelectItem value="essay">Essay</SelectItem>
                            </SelectContent>
                          </Select>
                          <div className="flex items-center gap-1 text-xs">
                            <span className="text-muted-foreground">Marks:</span>
                            <Input
                              type="number"
                              min={0}
                              value={q.points}
                              onChange={(e) =>
                                updateQuestion(q.uid, {
                                  points: Number(e.target.value),
                                })
                              }
                              className="h-7 w-16 text-xs bg-background"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            disabled={idx === 0}
                            onClick={() => moveQuestion(idx, -1)}
                            title="Move up"
                          >
                            <ArrowUpIcon className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7"
                            disabled={idx === questions.length - 1}
                            onClick={() => moveQuestion(idx, 1)}
                            title="Move down"
                          >
                            <ArrowDownIcon className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-7 text-destructive hover:text-destructive"
                            onClick={() => removeQuestion(q.uid)}
                            title="Delete question"
                          >
                            <Trash2Icon className="size-3.5" />
                          </Button>
                        </div>
                      </div>

                      {/* Question Body */}
                      <div className="p-4 space-y-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold">Question Text</Label>
                          <FormattedTextarea
                            rows={2}
                            value={q.text}
                            onChange={(val) => updateQuestion(q.uid, { text: val })}
                            placeholder="Type or paste your question here..."
                            className="text-sm"
                          />
                        </div>

                        {/* Optional Question Image */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-semibold flex items-center gap-1.5">
                              <ImageIcon className="size-3.5 text-muted-foreground" />
                              Question Image (optional)
                            </Label>
                            {q.imageUrl && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-6 text-[11px] text-destructive"
                                onClick={() =>
                                  updateQuestion(q.uid, { imageUrl: null })
                                }
                              >
                                <XIcon className="size-3 mr-1" />
                                Remove image
                              </Button>
                            )}
                          </div>
                          {q.imageUrl ? (
                            <img
                              src={q.imageUrl}
                              alt={`Question ${idx + 1}`}
                              className="max-h-48 rounded-lg border object-contain bg-muted/20"
                            />
                          ) : (
                            <UploadButton
                              label="Upload diagram / image"
                              onClientUploadComplete={(res) => {
                                if (res[0]?.url) {
                                  updateQuestion(q.uid, { imageUrl: res[0].url });
                                  toast.success("Image uploaded");
                                }
                              }}
                              onUploadError={(err) =>
                                toast.error(err.message || "Upload failed")
                              }
                            />
                          )}
                        </div>

                        {/* MCQ Answer Options */}
                        {q.type === "mcq" && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-semibold">
                                Answer Options (click circle to mark correct)
                              </Label>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs gap-1"
                                onClick={() => addOption(q.uid)}
                              >
                                <PlusIcon className="size-3" />
                                Add Option
                              </Button>
                            </div>

                            <div className="space-y-2">
                              {q.options.map((opt, oIdx) => (
                                <div
                                  key={opt.uid}
                                  className="flex items-center gap-2"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateOption(q.uid, opt.uid, {
                                        isCorrect: true,
                                      })
                                    }
                                    title={
                                      opt.isCorrect
                                        ? "Correct answer"
                                        : "Mark as correct answer"
                                    }
                                    className="shrink-0 text-muted-foreground hover:text-emerald-600 transition-colors"
                                  >
                                    {opt.isCorrect ? (
                                      <CheckCircle2Icon className="size-5 text-emerald-600" />
                                    ) : (
                                      <CircleIcon className="size-5" />
                                    )}
                                  </button>
                                  <span className="text-xs font-semibold text-muted-foreground w-5 shrink-0">
                                    {String.fromCharCode(65 + oIdx)}.
                                  </span>
                                  <Badge
                                    variant="outline"
                                    title={opt.id ? `Option DB ID: ${opt.id}` : "Will be assigned on save"}
                                    className="text-[10px] font-mono px-1.5 py-0 h-5 shrink-0 text-muted-foreground bg-muted/40"
                                  >
                                    {opt.id ? `#${opt.id}` : "New"}
                                  </Badge>
                                  <FormattedInput
                                    value={opt.text}
                                    onChange={(val) =>
                                      updateOption(q.uid, opt.uid, { text: val })
                                    }
                                    placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                                    className={`h-8 text-sm flex-1 ${
                                      opt.isCorrect
                                        ? "border-emerald-500/60 bg-emerald-500/5"
                                        : ""
                                    }`}
                                  />
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-7 text-muted-foreground hover:text-destructive shrink-0"
                                    disabled={q.options.length <= 2}
                                    onClick={() => removeOption(q.uid, opt.uid)}
                                    title="Remove option"
                                  >
                                    <Trash2Icon className="size-3.5" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Per-question Wiwarana / Worked Explanation */}
                        <div className="space-y-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Label className="text-xs font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                              <SparklesIcon className="size-3.5" />
                              Question Wiwarana (විවරණ / Worked Explanation)
                            </Label>
                            <div className="flex items-center gap-2">
                              {!isMock && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] border-amber-500/40 text-amber-700 dark:text-amber-300"
                                >
                                  Quick Quiz Wiwarana
                                </Badge>
                              )}
                              {q.wiwaranaImageUrl && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 text-[11px] text-destructive"
                                  onClick={() =>
                                    updateQuestion(q.uid, { wiwaranaImageUrl: null })
                                  }
                                >
                                  <XIcon className="size-3 mr-1" />
                                  Remove image
                                </Button>
                              )}
                            </div>
                          </div>

                          <FormattedTextarea
                            rows={2}
                            value={q.explanation}
                            onChange={(val) =>
                              updateQuestion(q.uid, { explanation: val })
                            }
                            placeholder="Write step-by-step Wiwarana explaining why the answer is correct..."
                            className="text-xs bg-background"
                          />

                          {q.wiwaranaImageUrl ? (
                            <img
                              src={q.wiwaranaImageUrl}
                              alt={`Question ${idx + 1} Wiwarana`}
                              className="max-h-44 rounded-lg border object-contain bg-background"
                            />
                          ) : (
                            <UploadButton
                              label="Attach Wiwarana diagram / worked solution image"
                              onClientUploadComplete={(res) => {
                                if (res[0]?.url) {
                                  updateQuestion(q.uid, {
                                    wiwaranaImageUrl: res[0].url,
                                  });
                                  toast.success("Wiwarana image uploaded");
                                }
                              }}
                              onUploadError={(err) =>
                                toast.error(err.message || "Upload failed")
                              }
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}

                {questions.length > 0 && (
                  <div className="flex justify-between pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1.5"
                      onClick={() =>
                        setQuestions((prev) => [...prev, newMcqQuestion()])
                      }
                    >
                      <PlusIcon className="size-3.5" />
                      Add Another Question
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      className="h-8 text-xs gap-1.5 font-semibold"
                      disabled={saving}
                      onClick={() => handleSaveQuiz()}
                    >
                      {saving ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <SaveIcon className="size-3.5" />
                      )}
                      Save All Changes
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Create New Quiz Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Quiz</DialogTitle>
            <DialogDescription className="text-xs">
              Set up the quiz details first, then add your questions in the builder.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateQuiz} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Quiz Title *</Label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Unit 1 Kinematics Quiz"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Subject / Unit</Label>
              <Select
                value={newUnitId || "none"}
                onValueChange={(v) => setNewUnitId(v === "none" || !v ? "" : v)}
              >
                <SelectTrigger className="w-full text-xs">
                  <SelectValue placeholder="Select a unit (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {allUnits.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.subjectName} › {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Duration (mins)</Label>
                <Input
                  type="number"
                  min={1}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Quiz Type</Label>
                <Select
                  value={newType}
                  onValueChange={(v) => v && setNewType(v)}
                >
                  <SelectTrigger className="w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Quiz">Quick Quiz</SelectItem>
                    <SelectItem value="Unit Test">Unit Test</SelectItem>
                    <SelectItem value="Mid-Term Exam">Mid-Term Exam</SelectItem>
                    <SelectItem value="Final Exam">Final Exam</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Level</Label>
                <Select
                  value={newLevel}
                  onValueChange={(v) => {
                    if (v === "Beginner" || v === "Intermediate" || v === "Advanced") {
                      setNewLevel(v);
                    }
                  }}
                >
                  <SelectTrigger className="w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Beginner">Beginner</SelectItem>
                    <SelectItem value="Intermediate">Intermediate</SelectItem>
                    <SelectItem value="Advanced">Advanced</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">MCQ Options</Label>
                <Select
                  value={String(newOptionCount)}
                  onValueChange={(v) => {
                    if (v === "4" || v === "5") setNewOptionCount(Number(v) as 4 | 5);
                  }}
                >
                  <SelectTrigger className="w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="4">4 (A–D)</SelectItem>
                    <SelectItem value="5">5 (A–E)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Description</Label>
              <Textarea
                rows={2}
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="Brief instructions or topics covered..."
                className="text-xs"
              />
            </div>

            <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  Quiz Wiwarana (optional)
                </Label>
                {newWiwaranaUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 text-[11px] text-destructive"
                    onClick={() => setNewWiwaranaUrl(null)}
                  >
                    <XIcon className="size-3 mr-1" />
                    Remove
                  </Button>
                )}
              </div>
              <Textarea
                rows={2}
                value={newWiwarana}
                onChange={(e) => setNewWiwarana(e.target.value)}
                placeholder="Optional overall Wiwarana notes..."
                className="text-xs bg-background"
              />
              {newWiwaranaUrl ? (
                <p className="text-[11px] text-emerald-700 font-medium truncate">
                  Attached: {newWiwaranaUrl}
                </p>
              ) : (
                <UploadButton
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  label="Upload Wiwarana PDF / Image"
                  onClientUploadComplete={(res) => {
                    if (res[0]?.url) {
                      setNewWiwaranaUrl(res[0].url);
                      toast.success("Wiwarana file uploaded");
                    }
                  }}
                  onUploadError={(err) =>
                    toast.error(err.message || "Upload failed")
                  }
                />
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={creating}>
                {creating ? "Creating..." : "Create Quiz"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
