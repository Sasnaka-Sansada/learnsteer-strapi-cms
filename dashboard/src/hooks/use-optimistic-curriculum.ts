"use client";

import { useOptimistic, useTransition } from "react";
import { useCurriculumStore } from "@/features/curriculum/store";
import { GradeLevel, CurriculumUnit, CurriculumLesson, CurriculumExam, CourseSubject, CurriculumModule } from "@/types/curriculum";

export type OptimisticAction =
  | { type: "ADD_COURSE"; payload: CourseSubject }
  | { type: "ADD_MODULE"; payload: CurriculumModule }
  | { type: "ADD_UNIT"; payload: CurriculumUnit }
  | { type: "ADD_LESSON"; payload: CurriculumLesson }
  | { type: "ADD_EXAM"; payload: CurriculumExam }
  | { type: "DELETE"; payload: { type: string; id: string | number } }
  | { type: "UPDATE"; payload: { type: string; id: string | number; name?: string; title?: string; summary?: string; description?: string } };

/**
 * Next.js React 19 useOptimistic hook wrapper for Curriculum state.
 * Immediately displays newly created units, lessons, modules, courses, and exams
 * while background server actions persist changes to PostgreSQL.
 */
export function useOptimisticCurriculum() {
  const { grades } = useCurriculumStore();
  const [isPending, startTransition] = useTransition();

  const [optimisticGrades, setOptimisticGrades] = useOptimistic<GradeLevel[], OptimisticAction>(
    grades,
    (state, action) => {
      switch (action.type) {
        case "ADD_COURSE": {
          const newCourse = action.payload;
          return state.map((g) =>
            g.id === newCourse.gradeId
              ? { ...g, subjects: [...g.subjects, newCourse] }
              : g
          );
        }
        case "ADD_MODULE": {
          const newMod = action.payload;
          return state.map((g) => ({
            ...g,
            subjects: g.subjects.map((s) =>
              s.id === newMod.subjectId
                ? { ...s, modules: [...s.modules, newMod] }
                : s
            ),
          }));
        }
        case "ADD_UNIT": {
          const newUnit = action.payload;
          return state.map((g) => ({
            ...g,
            subjects: g.subjects.map((s) => ({
              ...s,
              modules: s.modules.map((m) =>
                m.id === newUnit.moduleId
                  ? { ...m, units: [...m.units, newUnit] }
                  : m
              ),
            })),
          }));
        }
        case "ADD_LESSON": {
          const newLes = action.payload;
          return state.map((g) => ({
            ...g,
            subjects: g.subjects.map((s) => ({
              ...s,
              modules: s.modules.map((m) => ({
                ...m,
                units: m.units.map((u) =>
                  u.id === newLes.unitId
                    ? { ...u, lessons: [...u.lessons, newLes] }
                    : u
                ),
              })),
            })),
          }));
        }
        case "ADD_EXAM": {
          const newExam = action.payload;
          return state.map((g) => ({
            ...g,
            subjects: g.subjects.map((s) => ({
              ...s,
              modules: s.modules.map((m) => ({
                ...m,
                units: m.units.map((u) =>
                  u.id === newExam.unitId
                    ? { ...u, exams: [...u.exams, newExam] }
                    : u
                ),
              })),
            })),
          }));
        }
        case "DELETE": {
          const { type, id } = action.payload;
          return state.map((g) => ({
            ...g,
            subjects: g.subjects
              .filter((s) => type !== "subject" || s.id !== id)
              .map((s) => ({
                ...s,
                modules: s.modules
                  .filter((m) => type !== "module" || m.id !== id)
                  .map((m) => ({
                    ...m,
                    units: m.units
                      .filter((u) => type !== "unit" || u.id !== id)
                      .map((u) => ({
                        ...u,
                        lessons: u.lessons.filter((l) => type !== "lesson" || l.id !== id),
                        exams: u.exams.filter((ex) => type !== "exam" || ex.id !== id),
                      })),
                  })),
              })),
          }));
        }
        case "UPDATE": {
          const { type, id, name, title, description, summary } = action.payload;
          const today = new Date().toISOString().split("T")[0];
          return state.map((g) => ({
            ...g,
            subjects: g.subjects.map((s) => {
              if ((type === "course" || type === "subject") && s.id === id) {
                return { ...s, name: name || s.name, description: description || s.description, updatedAt: today };
              }
              return {
                ...s,
                modules: s.modules.map((m) => {
                  if (type === "module" && m.id === id) {
                    return { ...m, name: name || m.name, description: description || m.description, updatedAt: today };
                  }
                  return {
                    ...m,
                    units: m.units.map((u) => {
                      if (type === "unit" && u.id === id) {
                        return { ...u, name: name || u.name, summary: summary || u.summary, updatedAt: today };
                      }
                      return {
                        ...u,
                        lessons: u.lessons.map((les) => {
                          if (type === "lesson" && les.id === id) {
                            return { ...les, title: title || name || les.title, summary: summary || les.summary, updatedAt: today };
                          }
                          return les;
                        }),
                        exams: u.exams.map((ex) => {
                          if (type === "exam" && ex.id === id) {
                            return { ...ex, title: title || name || ex.title, summary: summary || ex.summary, updatedAt: today };
                          }
                          return ex;
                        }),
                      };
                    }),
                  };
                }),
              };
            }),
          }));
        }
        default:
          return state;
      }
    }
  );

  return {
    grades: optimisticGrades,
    setOptimisticGrades,
    isPending,
    startTransition,
  };
}
