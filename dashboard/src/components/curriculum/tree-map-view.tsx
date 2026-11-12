"use client";

import * as React from "react";
import { useCurriculumStore } from "@/features/curriculum/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  GraduationCapIcon,
  BookOpenIcon,
  FolderKanbanIcon,
  BookMarkedIcon,
  FileTextIcon,
  AwardIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from "lucide-react";

export function TreeMapView() {
  const { grades, openDetail } = useCurriculumStore();
  const [expandedNodes, setExpandedNodes] = React.useState<Record<string, boolean>>({
    "grade-12": true,
    "subj-g12-physics": true,
    "mod-mechanics": true,
    "unit-kinematics": true,
  });

  const toggleNode = (nodeId: string | number) => {
    const key = String(nodeId);
    setExpandedNodes((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  return (
    <div className="rounded-xl border bg-card p-4 space-y-4 shadow-xs">
      <div className="flex items-center justify-between border-b pb-3">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <span className="size-2 rounded-full bg-primary" />
            Curriculum Hierarchy Tree Map
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Expand nodes to inspect all connected academic branches and lessons
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="text-xs h-7"
            onClick={() => {
              const allExpanded: Record<string, boolean> = {};
              grades.forEach((g) => {
                allExpanded[g.id] = true;
                g.subjects.forEach((s) => {
                  allExpanded[s.id] = true;
                  s.modules.forEach((m) => {
                    allExpanded[m.id] = true;
                    m.units.forEach((u) => {
                      allExpanded[u.id] = true;
                    });
                  });
                });
              });
              setExpandedNodes(allExpanded);
            }}
          >
            Expand All
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-xs h-7"
            onClick={() => setExpandedNodes({})}
          >
            Collapse All
          </Button>
        </div>
      </div>

      <div className="space-y-3 font-sans text-xs">
        {grades.map((grade) => {
          const isGradeOpen = !!expandedNodes[grade.id];
          return (
            <div key={grade.id} className="rounded-lg border bg-muted/20 p-2.5 space-y-2">
              {/* Grade Row */}
              <div
                onClick={() => toggleNode(grade.id)}
                className="flex items-center justify-between cursor-pointer p-1.5 rounded-md hover:bg-muted/60 transition-colors"
              >
                <div className="flex items-center gap-2 font-bold text-foreground text-sm">
                  {isGradeOpen ? (
                    <ChevronDownIcon className="size-4 text-primary" />
                  ) : (
                    <ChevronRightIcon className="size-4 text-muted-foreground" />
                  )}
                  <GraduationCapIcon className="size-4 text-blue-600" />
                  <span>{grade.name}</span>
                  <Badge variant="outline" className="text-[10px] font-normal ml-1">
                    {grade.level}
                  </Badge>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {grade.subjects.length} subjects
                </span>
              </div>

              {/* Subjects Branch */}
              {isGradeOpen && (
                <div className="pl-6 border-l-2 border-primary/20 space-y-2 ml-3">
                  {grade.subjects.map((subject) => {
                    const isSubjOpen = !!expandedNodes[subject.id];
                    return (
                      <div key={subject.id} className="space-y-1.5">
                        <div
                          onClick={() => toggleNode(subject.id)}
                          className="flex items-center justify-between cursor-pointer p-1.5 rounded-md bg-card border hover:border-primary/50 transition-colors"
                        >
                          <div className="flex items-center gap-2 font-semibold text-foreground">
                            {isSubjOpen ? (
                              <ChevronDownIcon className="size-3.5 text-indigo-600" />
                            ) : (
                              <ChevronRightIcon className="size-3.5 text-muted-foreground" />
                            )}
                            <BookOpenIcon className="size-3.5 text-indigo-600" />
                            <span>{subject.name}</span>
                            <Badge variant="secondary" className="text-[9px] font-mono">
                              {subject.code}
                            </Badge>
                          </div>
                          <span className="text-[10px] text-muted-foreground">
                            {subject.modules.length} modules
                          </span>
                        </div>

                        {/* Modules Branch */}
                        {isSubjOpen && (
                          <div className="pl-6 border-l-2 border-indigo-500/20 space-y-1.5 ml-3">
                            {subject.modules.map((mod) => {
                              const isModOpen = !!expandedNodes[mod.id];
                              return (
                                <div key={mod.id} className="space-y-1.5">
                                  <div
                                    onClick={() => toggleNode(mod.id)}
                                    className="flex items-center justify-between cursor-pointer p-1.5 rounded-md bg-muted/40 hover:bg-muted/70 transition-colors"
                                  >
                                    <div className="flex items-center gap-2 font-medium text-foreground">
                                      {isModOpen ? (
                                        <ChevronDownIcon className="size-3.5 text-amber-600" />
                                      ) : (
                                        <ChevronRightIcon className="size-3.5 text-muted-foreground" />
                                      )}
                                      <FolderKanbanIcon className="size-3.5 text-amber-600" />
                                      <span>{mod.name}</span>
                                    </div>
                                    <span className="text-[10px] text-muted-foreground">
                                      {mod.units.length} units
                                    </span>
                                  </div>

                                  {/* Units Branch */}
                                  {isModOpen && (
                                    <div className="pl-6 border-l-2 border-amber-500/20 space-y-1.5 ml-3">
                                      {mod.units.map((unit) => {
                                        const isUnitOpen = !!expandedNodes[unit.id];
                                        return (
                                          <div key={unit.id} className="space-y-1">
                                            <div
                                              onClick={() => toggleNode(unit.id)}
                                              className="flex items-center justify-between cursor-pointer p-1.5 rounded-md bg-card border hover:border-emerald-500/60 transition-colors"
                                            >
                                              <div className="flex items-center gap-2 text-foreground font-medium">
                                                {isUnitOpen ? (
                                                  <ChevronDownIcon className="size-3.5 text-emerald-600" />
                                                ) : (
                                                  <ChevronRightIcon className="size-3.5 text-muted-foreground" />
                                                )}
                                                <BookMarkedIcon className="size-3.5 text-emerald-600" />
                                                <span>{unit.name}</span>
                                              </div>
                                              <span className="text-[10px] text-muted-foreground">
                                                {unit.lessons.length} lessons • {unit.exams.length} exams
                                              </span>
                                            </div>

                                            {/* Lessons & Exams */}
                                            {isUnitOpen && (
                                              <div className="pl-6 border-l-2 border-emerald-500/20 space-y-1 ml-3 pt-1">
                                                {unit.lessons.map((lesson) => (
                                                  <div
                                                    key={lesson.id}
                                                    onClick={() => openDetail(lesson)}
                                                    className="flex items-center justify-between p-1.5 rounded-md bg-blue-500/5 hover:bg-blue-500/10 border border-blue-500/20 cursor-pointer transition-colors"
                                                  >
                                                    <div className="flex items-center gap-2">
                                                      <FileTextIcon className="size-3 text-blue-600" />
                                                      <span className="font-semibold text-foreground">
                                                        {lesson.title}
                                                      </span>
                                                      <Badge variant="outline" className="text-[9px]">
                                                        {lesson.type}
                                                      </Badge>
                                                    </div>
                                                    <span className="text-[10px] text-emerald-600 font-semibold">
                                                      {lesson.status}
                                                    </span>
                                                  </div>
                                                ))}

                                                {unit.exams.map((exam) => (
                                                  <div
                                                    key={exam.id}
                                                    onClick={() => openDetail(exam)}
                                                    className="flex items-center justify-between p-1.5 rounded-md bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/20 cursor-pointer transition-colors"
                                                  >
                                                    <div className="flex items-center gap-2">
                                                      <AwardIcon className="size-3 text-rose-600" />
                                                      <span className="font-semibold text-rose-700 dark:text-rose-400">
                                                        {exam.title}
                                                      </span>
                                                      <Badge className="bg-rose-600 text-white text-[9px]">
                                                        {exam.type}
                                                      </Badge>
                                                    </div>
                                                    <span className="text-[10px] text-muted-foreground">
                                                      {exam.totalMarks} pts
                                                    </span>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
