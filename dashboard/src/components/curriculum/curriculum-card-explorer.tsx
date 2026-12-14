"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  useCurriculumStore,
} from "@/features/curriculum/store";
import { useCurriculumNav } from "@/hooks/use-curriculum-nav";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  GraduationCapIcon,
  BookOpenIcon,
  AwardIcon,
  ChevronRightIcon,
  SearchIcon,
  ClockIcon,
  CheckCircle2Icon,
  AlertCircleIcon,
  PlusIcon,
  ArrowRightIcon,
  AtomIcon,
  FlaskConicalIcon,
  BinaryIcon,
  Code2Icon,
  CompassIcon,
  ShapesIcon,
  UserIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CurriculumLesson, CurriculumEntityType } from "@/types/curriculum";
import { CreatePopoverButton } from "./create-popover-button";
import { useAuthStore } from "@/features/authentication/store";

import { useOptimisticCurriculum } from "@/hooks/use-optimistic-curriculum";

export function CurriculumCardExplorer() {
  const router = useRouter();
  const {
    openDetail,
    searchQuery,
    setSearchQuery,
    openModal,
    isLoading,
    loadError,
    loadHierarchyFromDb,
    deleteEntity,
    updateEntity,
  } = useCurriculumStore();
  const { grades } = useOptimisticCurriculum();
  const {
    activeGrade,
    activeSubject,
    activeModule,
    activeUnit,
    activeLevel,
    navigate,
    jumpToLevel,
  } = useCurriculumNav();
  const { currentUser, canDirectlyEdit } = useAuthStore();

  const [deletingItem, setDeletingItem] = React.useState<{
    type: CurriculumEntityType;
    id: string | number;
    name: string;
  } | null>(null);

  const [editingItem, setEditingItem] = React.useState<{
    type: CurriculumEntityType;
    id: string | number;
    name: string;
    description: string;
  } | null>(null);

  const [editName, setEditName] = React.useState("");
  const [editDesc, setEditDesc] = React.useState("");

  React.useEffect(() => {
    if (editingItem) {
      setEditName(editingItem.name || "");
      setEditDesc(editingItem.description || "");
    }
  }, [editingItem]);

  const canEditOrDelete = (item: any) => {
    if (!currentUser) return false;
    if (
      currentUser.role === "Super Administrator" ||
      currentUser.role === "Administrator" ||
      currentUser.role === "Developer"
    ) {
      return true;
    }
    const authorName = item.author || item.instructor || item.leadEducator;
    const authorEmail = item.authorEmail || item.leadEducatorEmail;
    if (authorName && currentUser.name && authorName.toLowerCase() === currentUser.name.toLowerCase()) return true;
    if (authorEmail && currentUser.email && authorEmail.toLowerCase() === currentUser.email.toLowerCase()) return true;
    return false;
  };

  // Icon mapping helper
  const getSubjectIcon = (iconName: string, className = "size-5") => {
    switch (iconName) {
      case "Atom":
        return <AtomIcon className={className} />;
      case "FlaskConical":
        return <FlaskConicalIcon className={className} />;
      case "Binary":
        return <BinaryIcon className={className} />;
      case "Code2":
        return <Code2Icon className={className} />;
      case "Compass":
        return <CompassIcon className={className} />;
      case "Shapes":
        return <ShapesIcon className={className} />;
      default:
        return <BookOpenIcon className={className} />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Published":
        return (
          <span className="flex items-center  text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-xs font-semibold gap-1">
            <CheckCircle2Icon className="size-3 -mt-0.5" />
            Published
          </span>
        );
      case "Approved":
        return (
          <span className="flex items-center  text-blue-600 dark:text-blue-400 border-blue-500/30 text-xs font-semibold gap-1">
            <CheckCircle2Icon className="size-3 -mt-0.5" />
            Approved
          </span>
        );
      case "Pending Review":
        return (
          <span className="flex items-center  text-amber-600 dark:text-amber-400 border-amber-500/30 text-xs font-semibold gap-1">
            <ClockIcon className="size-3 -mt-0.5" />
            Review
          </span>
        );
      case "Needs Revision":
        return (
          <span className="flex items-center  text-rose-600 dark:text-rose-400 border-rose-500/30 text-xs font-semibold gap-1">
            <AlertCircleIcon className="size-4" />
            Revision
          </span>
        );
      default:
        return (
          <span  className="text-[10px]">
            Draft
          </span>
        );
    }
  };

  // Search results filtering across everything
  const isSearching = searchQuery.trim().length > 0;
  const searchResults = React.useMemo(() => {
    if (!isSearching) return [];
    const query = searchQuery.toLowerCase();
    const results: {
      lesson: CurriculumLesson;
      gradeName: string;
      subjectName: string;
      moduleName: string;
      unitName: string;
    }[] = [];

    grades.forEach((g) => {
      g.subjects.forEach((s) => {
        s.modules.forEach((m) => {
          m.units.forEach((u) => {
            u.lessons.forEach((l) => {
              if (
                l.title.toLowerCase().includes(query) ||
                (l.summary && l.summary.toLowerCase().includes(query)) ||
                (l.tags && l.tags.some((t) => t.toLowerCase().includes(query))) ||
                u.name.toLowerCase().includes(query) ||
                m.name.toLowerCase().includes(query) ||
                s.name.toLowerCase().includes(query)
              ) {
                results.push({
                  lesson: l,
                  gradeName: g.name,
                  subjectName: s.name,
                  moduleName: m.name,
                  unitName: u.name,
                });
              }
            });
          });
        });
      });
    });
    return results;
  }, [grades, searchQuery, isSearching]);

  return (
    <>
      <div className="space-y-5 pt-0">
      {/* ========================================================================= */}
      {/* BREADCRUMB & LEVEL BACK BAR                                              */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 backdrop-blur-xs shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
          {/* Back button if inside a child level */}
          {/* {activeLevel !== "grades" && (
            <Button
              variant="outline"
              size="sm"
              onClick={goBackOneLevel}
              className="h-7 px-2.5 gap-1 text-xs font-semibold hover:bg-muted mr-1"
              title="Go back one level"
            >
              <ArrowLeftIcon className="size-3.5" />
              <span>Back</span>
            </Button>
          )} */}

          <Button
            variant={activeLevel === "grades" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => jumpToLevel("grades")}
            className={cn(
              "h-7 px-2 gap-1 text-sm font-semibold",
              activeLevel === "grades" && "bg-blue-500/10 text-blue-600 border border-blue-500/30"
            )}
          >
            <GraduationCapIcon className="size-3.5 text-blue-600" />
            All Grades
          </Button>

          {activeGrade && (
            <>
              <ChevronRightIcon className="size-3.5 text-muted-foreground shrink-0" />
              <Button
                variant={activeLevel === "subjects" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => jumpToLevel("subjects")}
                className={cn(
                  "h-7 px-2 text-sm font-semibold",
                  activeLevel === "subjects" &&
                    "bg-indigo-500/10 text-indigo-600 border border-indigo-500/30"
                )}
              >
                {activeGrade.name}
              </Button>
            </>
          )}

          {activeSubject && (
            <>
              <ChevronRightIcon className="size-3.5 text-muted-foreground shrink-0" />
              <Button
                variant={activeLevel === "modules" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => jumpToLevel("modules")}
                className={cn(
                  "h-7 px-2 text-sm font-semibold",
                  activeLevel === "modules" &&
                    "bg-amber-500/10 text-amber-600 border border-amber-500/30"
                )}
              >
                {activeSubject.name}
              </Button>
            </>
          )}

          {activeModule && (
            <>
              <ChevronRightIcon className="size-3.5 text-muted-foreground shrink-0" />
              <Button
                variant={activeLevel === "units" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => jumpToLevel("units")}
                className={cn(
                  "h-7 px-2 text-sm font-semibold",
                  activeLevel === "units" &&
                    "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                )}
              >
                {activeModule.name}
              </Button>
            </>
          )}

          {activeUnit && (
            <>
              <ChevronRightIcon className="size-3.5 text-muted-foreground shrink-0" />
              <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
                {activeUnit.name}
              </span>
            </>
          )}
        </div>

        {/* Search & Actions */}
        <div className="flex items-center gap-2">
          <div className="relative w-44 sm:w-56">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              placeholder="Search all lessons..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs bg-background"
            />
          </div>
          {/* <CreatePopoverButton size="sm" /> */}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* GLOBAL SEARCH RESULTS (When typing in search bar)                         */}
      {/* ========================================================================= */}
      {isSearching && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">
              Search Results for &ldquo;{searchQuery}&rdquo; ({searchResults.length} matches)
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSearchQuery("")}
              className="text-xs"
            >
              Clear Search
            </Button>
          </div>

          {searchResults.length === 0 ? (
            <div className="p-12 text-center border rounded-xl border-dashed bg-card/40 space-y-2">
              <BookOpenIcon className="size-8 mx-auto text-muted-foreground opacity-50" />
              <p className="text-sm font-medium text-muted-foreground">
                No lessons or curriculum units found matching &ldquo;{searchQuery}&rdquo;
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {searchResults.map(
                ({ lesson, gradeName, subjectName, moduleName, unitName }) => (
                  <Card
                    key={lesson.id}
                    onClick={() => openDetail(lesson)}
                    className="cursor-pointer hover:border-primary/60 hover:shadow-md transition-all group relative overflow-hidden bg-card"
                  >
                    <CardHeader className="p-4 pb-2">
                      <div className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1">
                        <span>{gradeName}</span>
                        <span>›</span>
                        <span className="text-primary">{subjectName}</span>
                        <span>›</span>
                        <span className="truncate">{moduleName}</span>
                        <span>›</span>
                        <span className="truncate text-foreground">{unitName}</span>
                      </div>
                      <CardTitle className="text-base font-bold group-hover:text-primary transition-colors line-clamp-1">
                        {lesson.title}
                      </CardTitle>
                      <CardDescription className="text-xs line-clamp-2 mt-1">
                        {lesson.summary}
                      </CardDescription>
                    </CardHeader>
                    <CardFooter className="p-4 pt-2 flex items-center justify-between text-xs text-muted-foreground border-t bg-muted/20">
                      <div className="flex items-center gap-2">
                        {getStatusBadge(lesson.status)}
                        <span className="flex items-center gap-1 text-[11px]">
                          <ClockIcon className="size-3" />
                          {lesson.targetMinutes}m
                        </span>
                      </div>
                      <span className="font-semibold text-primary text-[11px] flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                        View Lesson <ChevronRightIcon className="size-3" />
                      </span>
                    </CardFooter>
                  </Card>
                )
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SINGLE ACTIVE LEVEL CARD CANVAS                                           */}
      {/* ========================================================================= */}
      {!isSearching && (
        <div className="space-y-4">
          {/* ============================================================= */}
          {/* LEVEL 1 CARDS: ONLY GRADES                                    */}
          {/* ============================================================= */}
          {activeLevel === "grades" && (
            <div className="space-y-4">
              {/* <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600">
                    <span className="size-2 rounded-full bg-blue-600" />
                    Level 1 • Academic Grades
                  </div>
                  <h3 className="text-xl font-bold tracking-tight text-foreground mt-0.5">
                    Select a Grade to Explore
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Choose an educational tier to browse subjects, modules, units, and lessons.
                  </p>
                </div>
                <Badge variant="outline" className="text-xs font-medium">
                  {grades.length} Grades
                </Badge>
              </div> */}

              {isLoading && grades.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-44 rounded-xl bg-muted/40 animate-pulse border" />
                  ))}
                </div>
              ) : loadError && grades.length === 0 ? (
                <div className="p-12 text-center border rounded-xl border-dashed border-destructive/40 bg-destructive/5 space-y-3">
                  <AlertCircleIcon className="size-8 mx-auto text-destructive opacity-70" />
                  <p className="text-sm font-medium text-destructive">
                    Couldn&apos;t load the curriculum.
                  </p>
                  <p className="text-xs text-muted-foreground break-words">{loadError}</p>
                  <Button size="sm" variant="outline" onClick={() => loadHierarchyFromDb(true)}>
                    Retry
                  </Button>
                </div>
              ) : grades.length === 0 ? (
                <div className="p-12 text-center border rounded-xl border-dashed bg-card/40 space-y-2">
                  <BookOpenIcon className="size-8 mx-auto text-muted-foreground opacity-50" />
                  <p className="text-sm font-medium text-muted-foreground">
                    No curriculum data found in database.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {grades.map((grade) => {
                    let totalLessonsInGrade = 0;
                    grade.subjects.forEach((s) =>
                      s.modules.forEach((m) =>
                        m.units.forEach((u) => {
                          totalLessonsInGrade += u.lessons.length;
                        })
                      )
                    );

                    return (
                      <Card
                        key={grade.id}
                        onClick={() => navigate(grade.id)}
                        className={cn("cursor-pointer bg-linear-to-r hover:shadow-lg hover:scale-101 transition-all relative overflow-hidden group flex flex-col justify-between", grade.themeColor)}
                      >
                      {/* <div
                        className={cn("h-1.5 w-full bg-linear-to-r", grade.themeColor)}
                      /> */}
                      <CardHeader className="px-5 pt-3">
                        {/* <div className="flex items-center justify-between">
                          <Badge variant="default" className="font-bold text-xs">
                            {grade.code}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground font-medium">
                            {grade.level}
                          </span>
                        </div> */}
                        <CardTitle className="text-2xl font-bold mt-2 text-background  transition-colors">
                          {grade.name}
                        </CardTitle>
                        {/* <CardDescription className="text-xs line-clamp-2 mt-1">
                          {grade.description}
                        </CardDescription> */}
                      </CardHeader>

                      <CardFooter className="p-5 mt-8 flex items-center border-0! justify-between bg-transparent! text-xs text-muted-foreground">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-background">
                            {grade.subjects.length} Subjects
                          </span>
                          <span className="text-background">•</span>
                          <span className="text-background">{totalLessonsInGrade} Lessons</span>
                        </div>
                        {/* <span className="font-bold text-primary text-xs flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                          Enter Grade <ArrowRightIcon className="size-3.5" />
                        </span> */}
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>)}
            </div>
          )}

          {/* ============================================================= */}
          {/* LEVEL 2 CARDS: ONLY SUBJECTS / COURSES IN SELECTED GRADE      */}
          {/* ============================================================= */}
          {activeLevel === "subjects" && activeGrade && (
            <div className="space-y-4">
              {/* <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                    <span className="size-2 rounded-full bg-indigo-600" />
                    Level 2 • Subjects in {activeGrade.name}
                  </div>
                  <h3 className="text-xl font-bold tracking-tight text-foreground mt-0.5">
                    {activeGrade.name} Subjects & Courses ({activeGrade.subjects.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Click any subject card to view its core syllabus modules.
                  </p>
                </div>

                <Button
                  size="sm"
                  className="gap-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
                  onClick={() => openModal("course", { gradeId: activeGrade.id })}
                >
                  <PlusIcon className="size-3.5" />
                  Add Course
                </Button>
              </div> */}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {activeGrade.subjects.map((subject) => {
                  let lessonCount = 0;
                  subject.modules.forEach((m) =>
                    m.units.forEach((u) => (lessonCount += u.lessons.length))
                  );

                  return (
                    <Card
                      key={subject.id}
                      onClick={() => navigate(activeGrade.id, subject.id)}
                      className="cursor-pointer hover:border-indigo-500/60 hover:shadow-md hover:scale-101 transition-all relative overflow-hidden group border bg-card flex flex-col justify-between"
                    >
                      <CardHeader className="p-5 pb-3 pt-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
                              {getSubjectIcon(subject.iconName, "size-6")}
                            </div>
                            <CardTitle className="text-xl font-bold text-foreground group-hover:text-indigo-600 transition-colors">
                              {subject.name}
                            </CardTitle>
                          </div>
                          {canEditOrDelete(subject) && (
                            <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                title="Edit Subject"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingItem({
                                    type: "subject",
                                    id: subject.id,
                                    name: subject.name,
                                    description: subject.description || "",
                                  });
                                }}
                              >
                                <PencilIcon className="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                title="Delete Subject"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingItem({
                                    type: "subject",
                                    id: subject.id,
                                    name: subject.name,
                                  });
                                }}
                              >
                                <Trash2Icon className="size-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                        <CardDescription className="text-xs line-clamp-2 mt-4">
                          {subject.description}
                        </CardDescription>
                      </CardHeader>

                      <CardFooter className="p-5 border-0 bg-transparent flex items-center justify-between text-xs text-muted-foreground">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-foreground text-xs">
                            {subject.modules.length} Modules • {lessonCount} Lessons
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {subject.leadEducator}
                          </div>
                        </div>
                        {/* <span className="font-bold text-indigo-600 text-xs flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                          View Modules <ArrowRightIcon className="size-3.5" />
                        </span> */}
                      </CardFooter>
                    </Card>
                  );
                })}

                {/* Add Course Quick Card */}
                {canDirectlyEdit() && (
                  <Card
                    onClick={() => openModal("course", { gradeId: activeGrade.id })}
                    className="cursor-pointer border-dashed hover:border-indigo-500/60 hover:bg-indigo-500/5 transition-colors flex flex-col items-center justify-center p-6 text-center group min-h-[180px]"
                  >
                    <div className="size-11 rounded-full bg-muted group-hover:bg-indigo-500/10 text-muted-foreground group-hover:text-indigo-600 flex items-center justify-center transition-colors mb-2">
                      <PlusIcon className="size-5" />
                    </div>
                    <span className="font-bold text-sm text-foreground">Add New Subject</span>
                    <span className="text-xs text-muted-foreground mt-0.5">
                      Extend {activeGrade.name} curriculum
                    </span>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* ============================================================= */}
          {/* LEVEL 3 CARDS: ONLY MODULES IN SELECTED SUBJECT               */}
          {/* ============================================================= */}
          {activeLevel === "modules" && activeSubject && (
            <div className="space-y-4">
              {/* <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600">
                    <span className="size-2 rounded-full bg-amber-500" />
                    Level 3 • Modules in {activeSubject.name}
                  </div>
                  <h3 className="text-xl font-bold tracking-tight text-foreground mt-0.5">
                    {activeSubject.name} Modules ({activeSubject.modules.length})
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Click a module card to inspect its syllabus units and learning competencies.
                  </p>
                </div>

                <Button
                  size="sm"
                  className="gap-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
                  onClick={() =>
                    openModal("module", {
                      gradeId: activeGrade?.id,
                      subjectId: activeSubject.id,
                    })
                  }
                >
                  <PlusIcon className="size-3.5" />
                  Add Module
                </Button>
              </div> */}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {activeSubject.modules.map((mod, idx) => {
                  let lessonCount = 0;
                  mod.units.forEach((u) => (lessonCount += u.lessons.length));

                  return (
                    <Card
                      key={mod.id}
                      onClick={() => navigate(activeGrade?.id ?? null, activeSubject.id, mod.id)}
                      className="cursor-pointer hover:border-amber-500/60 hover:shadow-md hover:scale-101 transition-all relative overflow-hidden group border bg-card flex flex-col justify-between"
                    >
                      <CardHeader className="p-5 pb-3 pt-2">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-xl font-bold text-foreground group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                            {mod.name}
                          </CardTitle>
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className="font-mono text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                            >
                              Module 0{idx + 1}
                            </Badge>
                            {canEditOrDelete(mod) && (
                              <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                  title="Edit Module"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingItem({
                                      type: "module",
                                      id: mod.id,
                                      name: mod.name,
                                      description: mod.description || "",
                                    });
                                  }}
                                >
                                  <PencilIcon className="size-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                  title="Delete Module"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeletingItem({
                                      type: "module",
                                      id: mod.id,
                                      name: mod.name,
                                    });
                                  }}
                                >
                                  <Trash2Icon className="size-3.5" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                        <CardDescription className="text-xs line-clamp-2 mt-4">
                          {mod.description}
                        </CardDescription>
                      </CardHeader>

                      <CardFooter className="p-5  flex items-center justify-between text-xs text-muted-foreground border-0 bg-transparent">
                        <div className="font-semibold text-foreground text-xs">
                          {mod.units.length} Units • {lessonCount} Lessons
                        </div>
                        {/* <span className="font-bold text-amber-600 text-xs flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                          View Units <ArrowRightIcon className="size-3.5" />
                        </span> */}
                      </CardFooter>
                    </Card>
                  );
                })}

                {/* Add Module Quick Card */}
                {canDirectlyEdit() && (
                  <Card
                    onClick={() =>
                      openModal("module", {
                        gradeId: activeGrade?.id,
                        subjectId: activeSubject.id,
                      })
                    }
                    className="cursor-pointer border-dashed hover:border-amber-500/60 hover:bg-amber-500/5 transition-colors flex flex-col items-center justify-center p-6 text-center group min-h-[170px]"
                  >
                    <div className="size-11 rounded-full bg-muted group-hover:bg-amber-500/10 text-muted-foreground group-hover:text-amber-600 flex items-center justify-center transition-colors mb-2">
                      <PlusIcon className="size-5" />
                    </div>
                    <span className="font-bold text-sm text-foreground">Add New Module</span>
                    <span className="text-xs text-muted-foreground mt-0.5">
                      Add syllabus section to {activeSubject.name}
                    </span>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* ============================================================= */}
          {/* LEVEL 4 CARDS: ONLY UNITS IN SELECTED MODULE                  */}
          {/* ============================================================= */}
          {activeLevel === "units" && activeModule && (
            <div className="space-y-4">

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {activeModule.units.map((unit) => (
                  <Card
                    key={unit.id}
                    onClick={() => navigate(activeGrade?.id ?? null, activeSubject?.id ?? null, activeModule.id, unit.id)}
                    className="cursor-pointer hover:border-emerald-500/60 hover:shadow-md hover:scale-101 transition-all relative overflow-hidden group border bg-card flex flex-col justify-between"
                  >
                    <CardHeader className="p-5 pb-3 pt-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-xl font-bold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          {unit.name}
                        </CardTitle>
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className="font-mono text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                          >
                            {unit.code || "UNIT"}
                          </Badge>
                          {canEditOrDelete(unit) && (
                            <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                title="Edit Unit"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingItem({
                                    type: "unit",
                                    id: unit.id,
                                    name: unit.name,
                                    description: unit.summary || "",
                                  });
                                }}
                              >
                                <PencilIcon className="size-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                title="Delete Unit"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingItem({
                                    type: "unit",
                                    id: unit.id,
                                    name: unit.name,
                                  });
                                }}
                              >
                                <Trash2Icon className="size-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                      {/* <CardDescription className="text-xs line-clamp-2 mt-4">
                        {unit.summary}
                      </CardDescription> */}

                      {/* Competencies Preview */}
                      {/* {unit.learningCompetencies && unit.learningCompetencies.length > 0 && (
                        <div className="mt-3 p-2 rounded-lg bg-muted/40 border text-[11px] text-muted-foreground line-clamp-1">
                          <strong className="text-foreground">Goal:</strong> {unit.learningCompetencies[0]}
                        </div>
                      )} */}
                    </CardHeader>

                    <CardFooter className="p-5  flex items-center justify-between text-xs text-muted-foreground border-0 bg-transparent">
                      <div className="font-semibold text-foreground text-xs">
                        {unit.lessons.length} Lessons • {unit.exams.length} Quizzes
                      </div>
                      {/* <span className="font-bold text-emerald-600 text-xs flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                        Explore Lessons <ArrowRightIcon className="size-3.5" />
                      </span> */}
                    </CardFooter>
                  </Card>
                ))}

                {/* Add Unit Quick Card */}
                {canDirectlyEdit() && (
                  <Card
                    onClick={() =>
                      openModal("unit", {
                        gradeId: activeGrade?.id,
                        subjectId: activeSubject?.id,
                        moduleId: activeModule.id,
                      })
                    }
                    className="cursor-pointer border-dashed hover:border-emerald-500/60 hover:bg-emerald-500/5 transition-colors flex flex-col items-center justify-center p-6 text-center group min-h-[170px]"
                  >
                    <div className="size-11 rounded-full bg-muted group-hover:bg-emerald-500/10 text-muted-foreground group-hover:text-emerald-600 flex items-center justify-center transition-colors mb-2">
                      <PlusIcon className="size-5" />
                    </div>
                    <span className="font-bold text-sm text-foreground">Add New Unit</span>
                    <span className="text-xs text-muted-foreground mt-0.5">
                      Define topic within {activeModule.name}
                    </span>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* ============================================================= */}
          {/* LEVEL 5 CARDS: ONLY LESSONS & EXAMS IN SELECTED UNIT          */}
          {/* ============================================================= */}
          {activeLevel === "lessons" && activeUnit && (
            <div className="space-y-4">
              
              {/* Grid of ONLY Lesson & Exam Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {activeUnit.lessons.map((lesson, idx) => (
                  <Card
                    key={lesson.id}
                    onClick={() => openDetail(lesson)}
                    className="cursor-pointer hover:border-blue-500/60 hover:shadow-md hover:scale-101 transition-all group relative overflow-hidden bg-card border flex flex-col justify-between"
                  >
                    <CardHeader className="p-5 pt-3 pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-base font-bold text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                            {lesson.title}
                          </CardTitle>
                          <Badge variant="outline" className="text-[10px] font-mono">
                            Lesson 0{idx + 1}
                          </Badge>
                        </div>
                        {canEditOrDelete(lesson) && (
                          <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                              title="Edit Lesson"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingItem({
                                  type: "lesson",
                                  id: lesson.id,
                                  name: lesson.title,
                                  description: lesson.summary || "",
                                });
                              }}
                            >
                              <PencilIcon className="size-3.5" />
                            </Button>
                            {(currentUser?.role === "Super Administrator" ||
                              ((currentUser?.role === "Administrator" || currentUser?.role === "Developer") &&
                                lesson.status !== "Published")) && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                title="Delete Lesson"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingItem({
                                    type: "lesson",
                                    id: lesson.id,
                                    name: lesson.title,
                                  });
                                }}
                              >
                                <Trash2Icon className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </CardHeader>

                    <CardFooter className="p-4  flex items-center justify-between text-xs bg-transparent border-0 text-muted-foreground ">
                      <div className="flex items-center gap-1.5 text-xs">
                        <UserIcon className="size-3 text-muted-foreground" />
                        <span className="truncate max-w-[120px]">{lesson.author}</span>
                      </div>
                      <div className="flex items-center ml-auto gap-1.5">
                        {getStatusBadge(lesson.status)} 
                      </div>
                    </CardFooter>
                  </Card>
                ))}

                {/* Exam Cards */}
                {activeUnit.exams.map((exam) => (
                  <Card
                    key={exam.id}
                    onClick={() => openDetail(exam)}
                    className="cursor-pointer hover:border-rose-500/60 hover:shadow-md hover:scale-101 transition-all group relative overflow-hidden bg-rose-500/5 border border-rose-500/20 flex flex-col justify-between"
                  >
                    <CardHeader className="p-4 pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge className="bg-rose-600 text-white text-[10px]">
                          {exam.type}
                        </Badge>
                        <div className="flex items-center gap-1.5">
                          {getStatusBadge(exam.status || "Draft")}
                          <span className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
                            <ClockIcon className="size-3" />
                            {exam.durationMinutes}m
                          </span>
                          <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                            {currentUser && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-primary hover:bg-primary/10"
                                title="Open & Edit Quiz"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push(`/dashboard/quizzes?quizId=${exam.id}`);
                                }}
                              >
                                <PencilIcon className="size-3.5" />
                              </Button>
                            )}
                            {(currentUser?.role === "Super Administrator" ||
                              currentUser?.role === "Administrator" ||
                              currentUser?.role === "Developer") && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                title="Delete Quiz"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingItem({
                                    type: "exam",
                                    id: exam.id,
                                    name: exam.title,
                                  });
                                }}
                              >
                                <Trash2Icon className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>

                      <CardTitle className="text-base font-bold mt-2 text-foreground group-hover:text-rose-600 transition-colors line-clamp-1">
                        {exam.title}
                      </CardTitle>

                      <CardDescription className="text-xs line-clamp-2 mt-4">
                        {exam.summary}
                      </CardDescription>

                      <div className="grid grid-cols-2 gap-2 mt-3 text-[11px]">
                        <div className="p-1.5 rounded-md bg-background border text-center font-medium">
                          {exam.questionsCount} Questions
                        </div>
                        <div className="p-1.5 rounded-md bg-background border text-center font-bold text-emerald-600">
                          {exam.passingPercentage}% to pass
                        </div>
                      </div>
                    </CardHeader>

                    <CardFooter className="p-4 flex items-center justify-between text-xs text-muted-foreground border-0 bg-transparent">
                      <span className="text-[11px]">Total: {exam.totalMarks} Marks</span>
                    </CardFooter>
                  </Card>
                ))}

                {/* Add Lesson Quick Card */}
                {canDirectlyEdit() && (
                  <Card
                    onClick={() =>
                      openModal("lesson", {
                        gradeId: activeGrade?.id,
                        subjectId: activeSubject?.id,
                        moduleId: activeModule?.id,
                        unitId: activeUnit.id,
                      })
                    }
                    className="cursor-pointer border-dashed hover:border-blue-500/60 hover:bg-blue-500/5 transition-colors flex flex-col items-center justify-center p-6 text-center group min-h-[170px]"
                  >
                    <div className="size-11 rounded-full bg-muted group-hover:bg-blue-500/10 text-muted-foreground group-hover:text-blue-600 flex items-center justify-center transition-colors mb-2">
                      <PlusIcon className="size-5" />
                    </div>
                    <span className="font-bold text-sm text-foreground">Add New Lesson</span>
                    <span className="text-xs text-muted-foreground mt-0.5">
                      Create learning module in {activeUnit.name}
                    </span>
                  </Card>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deletingItem} onOpenChange={(open) => !open && setDeletingItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
              <Trash2Icon className="size-4" />
              Confirm Permanent Deletion
            </DialogTitle>
            <DialogDescription className="text-xs pt-1.5 leading-relaxed">
              Are you sure you want to delete <strong className="text-foreground">&ldquo;{deletingItem?.name}&rdquo;</strong>? This action cannot be undone and will permanently remove it from the curriculum hierarchy.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-3">
            <Button variant="outline" size="sm" onClick={() => setDeletingItem(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                if (deletingItem) {
                  deleteEntity(deletingItem.type, deletingItem.id);
                  toast.success(`"${deletingItem.name}" deleted successfully`);
                  setDeletingItem(null);
                }
              }}
            >
              Delete Permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Details Modal */}
      <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
        <DialogContent className="sm:max-w-lg">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editingItem) {
                if (!editName.trim()) {
                  toast.error("Name cannot be empty");
                  return;
                }
                updateEntity(editingItem.type, editingItem.id, {
                  name: editName.trim(),
                  title: editName.trim(),
                  description: editDesc.trim(),
                  summary: editDesc.trim(),
                });
                toast.success(`"${editName.trim()}" updated successfully`);
                setEditingItem(null);
              }
            }}
            className="space-y-4"
          >
            <DialogHeader>
              <DialogTitle className="text-base font-bold flex items-center gap-2">
                <PencilIcon className="size-4 text-primary" />
                Edit {editingItem?.type.toUpperCase()} Details
              </DialogTitle>
              <DialogDescription className="text-xs">
                Update the title and description for this curriculum item.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-1">
              <div className="space-y-1">
                <Label htmlFor="edit-name-field" className="text-xs font-semibold">
                  Name / Title
                </Label>
                <Input
                  id="edit-name-field"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="h-9 text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="edit-desc-field" className="text-xs font-semibold">
                  Description / Summary
                </Label>
                <Textarea
                  id="edit-desc-field"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="min-h-[100px] text-xs leading-relaxed"
                  rows={4}
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingItem(null)}>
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
