"use client";

import * as React from "react";
import { useCurriculumStore } from "@/features/curriculum/store";
import { useCurriculumNav } from "@/hooks/use-curriculum-nav";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  GraduationCapIcon,
  BookOpenIcon,
  FolderKanbanIcon,
  BookMarkedIcon,
  FileTextIcon,
  ChevronRightIcon,
  PlusIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

import { Skeleton } from "@/components/ui/skeleton";

import { useOptimisticCurriculum } from "@/hooks/use-optimistic-curriculum";

export function CascadeColumnView() {
  const {
    openDetail,
    openModal,
    isLoading,
  } = useCurriculumStore();
  const { grades } = useOptimisticCurriculum();
  const {
    gradeId: selectedGradeId,
    subjectId: selectedSubjectId,
    moduleId: selectedModuleId,
    unitId: selectedUnitId,
    navigate,
  } = useCurriculumNav();

  if (isLoading && grades.length === 0) {
    return (
      <div className="rounded-xl border bg-card shadow-xs overflow-hidden p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 min-h-[460px]">
          {[1, 2, 3, 4, 5].map((col) => (
            <div key={col} className="p-3 border rounded-lg bg-muted/20 space-y-3">
              <Skeleton className="h-6 w-24 rounded" />
              <div className="space-y-2 pt-2">
                <Skeleton className="h-10 w-full rounded-md" />
                <Skeleton className="h-10 w-full rounded-md" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const activeGrade = grades.find((g) => String(g.id) === selectedGradeId) || grades[0];
  const activeSubject =
    activeGrade?.subjects.find((s) => String(s.id) === selectedSubjectId) ||
    (activeGrade?.subjects && activeGrade.subjects.length > 0 ? activeGrade.subjects[0] : null);
  const activeModule =
    activeSubject?.modules.find((m) => String(m.id) === selectedModuleId) ||
    (activeSubject?.modules && activeSubject.modules.length > 0 ? activeSubject.modules[0] : null);
  const activeUnit =
    activeModule?.units.find((u) => String(u.id) === selectedUnitId) ||
    (activeModule?.units && activeModule.units.length > 0 ? activeModule.units[0] : null);

  return (
    <div className="rounded-xl border bg-card shadow-xs overflow-hidden">
      <div className="p-3 border-b bg-muted/40 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-bold text-xs uppercase tracking-wider text-foreground">
            Cascading Column Explorer
          </span>
          <Badge variant="outline" className="text-[10px]">
            Mac Finder View
          </Badge>
        </div>
        <span className="text-xs text-muted-foreground">
          Select items across columns to navigate hierarchy
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x min-h-[460px]">
        {/* Column 1: Grades */}
        <div className="flex flex-col bg-muted/10">
          <div className="p-2.5 border-b bg-muted/30 flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
            <span className="flex items-center gap-1.5 text-blue-600">
              <GraduationCapIcon className="size-3.5" /> Grade
            </span>
            <span className="text-[10px] font-normal">{grades.length}</span>
          </div>
          <div className="p-2 space-y-1.5 flex-1 overflow-y-auto max-h-[420px]">
            {grades.map((grade) => {
              const isSelected = (selectedGradeId || String(grades[0]?.id)) === String(grade.id);
              return (
                <div
                  key={grade.id}
                  onClick={() => navigate(grade.id)}
                  className={cn(
                    "p-2.5 rounded-lg border text-xs cursor-pointer transition-all flex items-center justify-between group",
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary font-bold shadow-xs"
                      : "bg-card hover:bg-accent border-border/60"
                  )}
                >
                  <div className="space-y-0.5">
                    <div>{grade.name}</div>
                    <div
                      className={cn(
                        "text-[10px]",
                        isSelected ? "text-primary-foreground/80" : "text-muted-foreground"
                      )}
                    >
                      {grade.subjects.length} subjects
                    </div>
                  </div>
                  <ChevronRightIcon className="size-4 opacity-70 group-hover:translate-x-0.5 transition-transform" />
                </div>
              );
            })}
          </div>
        </div>

        {/* Column 2: Subjects */}
        <div className="flex flex-col bg-muted/10">
          <div className="p-2.5 border-b bg-muted/30 flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
            <span className="flex items-center gap-1.5 text-indigo-600">
              <BookOpenIcon className="size-3.5" /> Subject
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-5 rounded"
              onClick={() => openModal("course", { gradeId: activeGrade?.id })}
            >
              <PlusIcon className="size-3" />
            </Button>
          </div>
          <div className="p-2 space-y-1.5 flex-1 overflow-y-auto max-h-[420px]">
            {activeGrade?.subjects.map((subj) => {
              const isSelected =
                (selectedSubjectId || String(activeGrade.subjects[0]?.id)) === String(subj.id);
              return (
                <div
                  key={subj.id}
                  onClick={() => navigate(activeGrade.id, subj.id)}
                  className={cn(
                    "p-2.5 rounded-lg border text-xs cursor-pointer transition-all flex items-center justify-between group",
                    isSelected
                      ? "bg-indigo-600 text-white border-indigo-600 font-bold shadow-xs"
                      : "bg-card hover:bg-accent border-border/60"
                  )}
                >
                  <div className="space-y-0.5 min-w-0 pr-1">
                    <div className="truncate">{subj.name}</div>
                    <div
                      className={cn(
                        "text-[10px]",
                        isSelected ? "text-indigo-100" : "text-muted-foreground"
                      )}
                    >
                      {subj.modules.length} modules
                    </div>
                  </div>
                  <ChevronRightIcon className="size-4 opacity-70 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </div>
              );
            })}
          </div>
        </div>

        {/* Column 3: Modules */}
        <div className="flex flex-col bg-muted/10">
          <div className="p-2.5 border-b bg-muted/30 flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
            <span className="flex items-center gap-1.5 text-amber-600">
              <FolderKanbanIcon className="size-3.5" /> Module
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-5 rounded"
              onClick={() =>
                openModal("module", {
                  gradeId: activeGrade?.id,
                  subjectId: activeSubject?.id,
                })
              }
            >
              <PlusIcon className="size-3" />
            </Button>
          </div>
          <div className="p-2 space-y-1.5 flex-1 overflow-y-auto max-h-[420px]">
            {activeSubject?.modules.map((mod) => {
              const isSelected =
                (selectedModuleId || String(activeSubject.modules[0]?.id)) === String(mod.id);
              return (
                <div
                  key={mod.id}
                  onClick={() => navigate(activeGrade?.id ?? null, activeSubject.id, mod.id)}
                  className={cn(
                    "p-2.5 rounded-lg border text-xs cursor-pointer transition-all flex items-center justify-between group",
                    isSelected
                      ? "bg-amber-600 text-white border-amber-600 font-bold shadow-xs"
                      : "bg-card hover:bg-accent border-border/60"
                  )}
                >
                  <div className="space-y-0.5 min-w-0 pr-1">
                    <div className="truncate">{mod.name}</div>
                    <div
                      className={cn(
                        "text-[10px]",
                        isSelected ? "text-amber-100" : "text-muted-foreground"
                      )}
                    >
                      {mod.units.length} units
                    </div>
                  </div>
                  <ChevronRightIcon className="size-4 opacity-70 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </div>
              );
            })}
          </div>
        </div>

        {/* Column 4: Units */}
        <div className="flex flex-col bg-muted/10">
          <div className="p-2.5 border-b bg-muted/30 flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
            <span className="flex items-center gap-1.5 text-emerald-600">
              <BookMarkedIcon className="size-3.5" /> Unit
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-5 rounded"
              onClick={() =>
                openModal("unit", {
                  gradeId: activeGrade?.id,
                  subjectId: activeSubject?.id,
                  moduleId: activeModule?.id,
                })
              }
            >
              <PlusIcon className="size-3" />
            </Button>
          </div>
          <div className="p-2 space-y-1.5 flex-1 overflow-y-auto max-h-[420px]">
            {activeModule?.units.map((unit) => {
              const isSelected =
                (selectedUnitId || String(activeModule.units[0]?.id)) === String(unit.id);
              return (
                <div
                  key={unit.id}
                  onClick={() => navigate(activeGrade?.id ?? null, activeSubject?.id ?? null, activeModule.id, unit.id)}
                  className={cn(
                    "p-2.5 rounded-lg border text-xs cursor-pointer transition-all flex items-center justify-between group",
                    isSelected
                      ? "bg-emerald-600 text-white border-emerald-600 font-bold shadow-xs"
                      : "bg-card hover:bg-accent border-border/60"
                  )}
                >
                  <div className="space-y-0.5 min-w-0 pr-1">
                    <div className="truncate">{unit.name}</div>
                    <div
                      className={cn(
                        "text-[10px]",
                        isSelected ? "text-emerald-100" : "text-muted-foreground"
                      )}
                    >
                      {unit.lessons.length} lessons
                    </div>
                  </div>
                  <ChevronRightIcon className="size-4 opacity-70 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </div>
              );
            })}
          </div>
        </div>

        {/* Column 5: Lessons & Exams */}
        <div className="flex flex-col bg-muted/10">
          <div className="p-2.5 border-b bg-muted/30 flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
            <span className="flex items-center gap-1.5 text-blue-600">
              <FileTextIcon className="size-3.5" /> Lesson / Exam
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-5 rounded"
              onClick={() =>
                openModal("lesson", {
                  gradeId: activeGrade?.id,
                  subjectId: activeSubject?.id,
                  moduleId: activeModule?.id,
                  unitId: activeUnit?.id,
                })
              }
            >
              <PlusIcon className="size-3" />
            </Button>
          </div>
          <div className="p-2 space-y-1.5 flex-1 overflow-y-auto max-h-[420px]">
            {activeUnit?.lessons.map((les) => (
              <div
                key={les.id}
                onClick={() => openDetail(les)}
                className="p-2.5 rounded-lg border bg-card hover:border-blue-500 text-xs cursor-pointer transition-all space-y-1 group hover:shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground truncate group-hover:text-blue-600 transition-colors">
                    {les.title}
                  </span>
                  <Badge variant="outline" className="text-[9px] font-mono px-1">
                    {les.targetMinutes}m
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span>{les.type}</span>
                  <span
                    className={cn(
                      "font-semibold",
                      les.status === "Published"
                        ? "text-emerald-600"
                        : les.status === "Approved"
                        ? "text-blue-600"
                        : "text-amber-600"
                    )}
                  >
                    {les.status}
                  </span>
                </div>
              </div>
            ))}

            {activeUnit?.exams.map((exam) => (
              <div
                key={exam.id}
                onClick={() => openDetail(exam)}
                className="p-2.5 rounded-lg border bg-rose-500/5 border-rose-500/30 hover:border-rose-600 text-xs cursor-pointer transition-all space-y-1 group hover:shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-rose-700 dark:text-rose-400 truncate">
                    {exam.title}
                  </span>
                  <Badge className="bg-rose-600 text-white text-[9px] px-1">
                    {exam.type}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span>{exam.totalMarks} Marks</span>
                  <span className="text-emerald-600 font-bold">{exam.passingPercentage}% Pass</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
