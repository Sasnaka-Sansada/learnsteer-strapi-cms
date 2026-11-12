"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCurriculumStore } from "@/features/curriculum/store";
import { GradeLevel, CourseSubject, CurriculumModule, CurriculumUnit } from "@/types/curriculum";

export type NavLevel = "grades" | "subjects" | "modules" | "units" | "lessons";

export interface CurriculumNav {
  // Raw URL param values (null if not set)
  gradeId: string | null;
  subjectId: string | null;
  moduleId: string | null;
  unitId: string | null;

  // Derived active entities from grades data
  activeGrade: GradeLevel | undefined;
  activeSubject: CourseSubject | undefined;
  activeModule: CurriculumModule | undefined;
  activeUnit: CurriculumUnit | undefined;

  // Current level name
  activeLevel: NavLevel;

  // Navigate to a specific branch (sets all four params at once)
  navigate: (
    gradeId: string | number | null,
    subjectId?: string | number | null,
    moduleId?: string | number | null,
    unitId?: string | number | null
  ) => void;

  // Jump up to a level (clears deeper params)
  jumpToLevel: (level: NavLevel) => void;

  // Go back one level
  goBack: () => void;
}

export function useCurriculumNav(): CurriculumNav {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { grades } = useCurriculumStore();

  // ── Read from URL ──────────────────────────────────────────────────────────
  const gradeId = searchParams.get("gradeId");
  const subjectId = searchParams.get("subjectId");
  const moduleId = searchParams.get("moduleId");
  const unitId = searchParams.get("unitId");

  // ── Derive active entities ─────────────────────────────────────────────────
  const activeGrade = grades.find((g) => String(g.id) === gradeId);
  const activeSubject = activeGrade?.subjects.find((s) => String(s.id) === subjectId);
  const activeModule = activeSubject?.modules.find((m) => String(m.id) === moduleId);
  const activeUnit = activeModule?.units.find((u) => String(u.id) === unitId);

  // ── Active level ───────────────────────────────────────────────────────────
  const activeLevel: NavLevel = activeUnit
    ? "lessons"
    : activeModule
    ? "units"
    : activeSubject
    ? "modules"
    : activeGrade
    ? "subjects"
    : "grades";

  // ── URL writer helper ──────────────────────────────────────────────────────
  const pushParams = (params: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(params)) {
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
    }
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  };

  // ── Actions ────────────────────────────────────────────────────────────────
  const navigate = (
    gId: string | number | null,
    sId?: string | number | null,
    mId?: string | number | null,
    uId?: string | number | null
  ) => {
    pushParams({
      gradeId: gId ? String(gId) : null,
      subjectId: sId ? String(sId) : null,
      moduleId: mId ? String(mId) : null,
      unitId: uId ? String(uId) : null,
    });
  };

  const jumpToLevel = (level: NavLevel) => {
    switch (level) {
      case "grades":
        pushParams({ gradeId: null, subjectId: null, moduleId: null, unitId: null });
        break;
      case "subjects":
        pushParams({ subjectId: null, moduleId: null, unitId: null });
        break;
      case "modules":
        pushParams({ moduleId: null, unitId: null });
        break;
      case "units":
        pushParams({ unitId: null });
        break;
      case "lessons":
        // Already at lessons level — no-op
        break;
    }
  };

  const goBack = () => {
    if (unitId) {
      pushParams({ unitId: null });
    } else if (moduleId) {
      pushParams({ moduleId: null, unitId: null });
    } else if (subjectId) {
      pushParams({ subjectId: null, moduleId: null, unitId: null });
    } else if (gradeId) {
      pushParams({ gradeId: null, subjectId: null, moduleId: null, unitId: null });
    }
  };

  return {
    gradeId,
    subjectId,
    moduleId,
    unitId,
    activeGrade,
    activeSubject,
    activeModule,
    activeUnit,
    activeLevel,
    navigate,
    jumpToLevel,
    goBack,
  };
}
