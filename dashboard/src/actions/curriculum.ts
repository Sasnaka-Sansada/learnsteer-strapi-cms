"use server";

import { revalidatePath } from "next/cache";
import { cmsFetch } from "@/lib/strapi";
import { CourseSubject, CurriculumUnit, GradeLevel } from "@/types/curriculum";
import { CourseFormInput, UnitFormInput, LessonFormInput, ExamFormInput } from "@/lib/validations/curriculum";

/**
 * Curriculum data now lives in Strapi (subjects, units, lessons, quizzes).
 * These actions keep the exact signatures and return shapes the UI was built
 * on; the reads and writes go to /api/cms on the Strapi server.
 */

function safeRevalidatePath(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // Gracefully handle calls outside Next.js request context (e.g. testing/scripts)
  }
}

type Row = Record<string, any>;
const day = (d?: string | null) => (d ? d.split("T")[0] : "2026-01-01");

/**
 * Builds the GradeLevel (stream) -> subject -> module -> unit -> lesson tree the UI uses.
 */
export async function getCurriculumHierarchyAction(): Promise<{
  success: boolean;
  data: GradeLevel[];
  error?: string;
}> {
  const r = await cmsFetch<Row[]>("/hierarchy");
  if (!r.success) {
    return { success: false, data: [], error: r.error || "Failed to load curriculum" };
  }
  const dbSubjects = r.data || [];
  if (dbSubjects.length === 0) return { success: true, data: [] };

  // Group subjects by stream to construct GradeLevel hierarchy
  const streamGroups: Record<string, CourseSubject[]> = {};

  for (const sub of dbSubjects) {
    const streamKey = sub.stream || "General";
    const gradeId = `stream-${streamKey.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;

    const mappedUnits: CurriculumUnit[] = (sub.units || []).map((u: Row) => ({
      id: u.id,
      subjectId: sub.id,
      gradeId,
      moduleId: `mod-${sub.id}-1`,
      order: u.orderIndex || u.unitNumber,
      unitNumber: u.unitNumber,
      name: u.name,
      code: `UNIT-${String(u.unitNumber).padStart(2, "0")}`,
      description: u.description || "",
      summary: u.description || "",
      color: u.color || "#059669",
      difficulty: "Intermediate",
      learningCompetencies: [],
      lessons: (u.lessons || []).map((les: Row) => ({
        id: les.id,
        unitId: u.id,
        moduleId: `mod-${sub.id}-1`,
        subjectId: sub.id,
        gradeId,
        order: les.orderIndex || les.lessonNumber,
        lessonNumber: les.lessonNumber,
        title: les.title,
        type: les.lessonType || "Video",
        instructor: les.instructor || "Instructor",
        author: les.authorName || les.instructor || "Instructor",
        authorEmail: les.authorEmail || undefined,
        videoUrl: les.videoUrl || "",
        durationMin: les.durationMin || 45,
        targetMinutes: les.durationMin || 45,
        isVisible: !!les.isVisible,
        isLocked: !!les.isLocked,
        status: les.status,
        summary: les.summary || les.notes?.[0]?.contentMarkdown || les.title,
        bodyHtml:
          les.bodyHtml ||
          les.notes?.find((n: Row) => n.sectionType === "html" || n.sectionType === "text")?.contentMarkdown ||
          "",
        targetDifficulty: les.targetDifficulty || "Intermediate",
        reviewer: les.reviewer || undefined,
        reviewerEmail: les.reviewerEmail || undefined,
        reviewNotes: les.reviewNotes || undefined,
        tags: les.tags || [],
        notes: (les.notes || []).map((n: Row) => ({
          id: n.id,
          lessonId: n.lessonId,
          sectionType: n.sectionType || "text",
          title: n.title || "",
          contentMarkdown: n.contentMarkdown,
          imageUrl: n.imageUrl || undefined,
          orderIndex: n.orderIndex || 1,
        })),
        resources: (les.resources || []).map((res: Row) => ({
          id: res.id,
          title: res.title,
          url: res.fileUrl,
          type: res.fileType || "PDF",
          size: res.fileSize || undefined,
          color: res.color || undefined,
        })),
        createdAt: day(les.createdAt),
        updatedAt: day(les.updatedAt),
      })),
      exams: (u.quizzes || []).map((q: Row) => ({
        id: q.id,
        unitId: u.id,
        moduleId: `mod-${sub.id}-1`,
        subjectId: sub.id,
        gradeId,
        title: q.title,
        type: q.isMock ? "Mid-Term Exam" : "Quiz",
        durationMinutes: q.durationMin || 45,
        totalMarks: 100,
        passingPercentage: 60,
        questionsCount: 10,
        status: q.isVisible ? "Published" : "Draft",
        summary: q.description || "",
        createdAt: day(q.createdAt),
      })),
      createdAt: day(u.createdAt),
    })) as CurriculumUnit[];

    const courseSub: CourseSubject = {
      id: sub.id,
      gradeId,
      name: sub.name,
      code: sub.code,
      stream: sub.stream,
      medium: sub.medium,
      iconName: sub.icon || "BookOpen",
      color: sub.color || "blue",
      colorScheme: sub.color || "blue",
      orderIndex: sub.orderIndex || 1,
      description: `Advanced Level ${sub.name} curriculum (${sub.stream})`,
      units: mappedUnits,
      modules: [
        {
          id: `mod-${sub.id}-1`,
          subjectId: sub.id,
          gradeId,
          order: 1,
          name: `${sub.name} Core Syllabus`,
          code: `${sub.code}-MOD1`,
          description: `Primary syllabus and modules for ${sub.name}`,
          estimatedHours: 120,
          units: mappedUnits,
          createdAt: day(sub.createdAt),
        },
      ],
      createdAt: day(sub.createdAt),
    } as CourseSubject;

    if (!streamGroups[streamKey]) streamGroups[streamKey] = [];
    streamGroups[streamKey].push(courseSub);
  }

  const colors = [
    "from-blue-600 to-indigo-700",
    "from-emerald-600 to-teal-700",
    "from-amber-600 to-orange-700",
    "from-purple-600 to-indigo-800",
  ];
  const resultGrades: GradeLevel[] = Object.entries(streamGroups).map(([streamName, subjectList], index) => ({
    id: `stream-${streamName.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
    name: `${streamName} Stream`,
    code: `AL-${streamName.slice(0, 3).toUpperCase()}`,
    stream: streamName,
    medium: "Sinhala",
    level: "G.C.E. Advanced Level",
    description: `Comprehensive Advanced Level syllabus for ${streamName}`,
    themeColor: colors[index % colors.length],
    iconName: "GraduationCap",
    subjects: subjectList,
    createdAt: "2026-01-01",
  })) as GradeLevel[];

  return { success: true, data: resultGrades };
}

async function write(path: string, method: string, body?: unknown) {
  const r = await cmsFetch<any>(path, { method, body });
  if (r.success) safeRevalidatePath("/dashboard/content");
  else console.error(`[cms] ${method} ${path} failed:`, r.error);
  return r.success ? { success: true, data: r.data } : { success: false, error: r.error };
}

/**
 * Server Action: Create Subject
 */
export async function createSubjectAction(input: CourseFormInput & { gradeId?: string | number }) {
  return write("/subjects", "POST", input);
}

/**
 * Server Action: Create Unit
 */
export async function createUnitAction(input: UnitFormInput & { subjectId: string | number; order?: number }) {
  return write("/units", "POST", input);
}

export interface NoteSectionInput {
  id?: number;
  title: string;
  sectionType?: "html" | "text" | "tip" | "phase" | "image";
  content: string;
  imageUrl?: string | null;
}

/**
 * Server Action: Create Lesson
 */
export async function createLessonAction(
  input: LessonFormInput & {
    unitId: string | number;
    authorName?: string;
    authorEmail?: string;
    noteSections?: NoteSectionInput[];
  }
) {
  return write("/lessons", "POST", input);
}

/**
 * Server Action: Create Exam / Quiz
 */
export async function createExamAction(input: ExamFormInput & { unitId?: string | number; subjectId?: string | number }) {
  return write("/quizzes", "POST", input);
}

/**
 * Server Action: Update Lesson
 */
export async function updateLessonAction(
  lessonId: string | number,
  updates: {
    title?: string;
    instructor?: string;
    author?: string;
    authorName?: string;
    authorEmail?: string;
    videoUrl?: string;
    durationMin?: number;
    targetMinutes?: number;
    lessonType?: string;
    type?: string;
    isVisible?: boolean;
    isLocked?: boolean;
    summary?: string;
    bodyHtml?: string;
    noteSections?: NoteSectionInput[];
    targetDifficulty?: string;
    reviewer?: string;
    reviewerEmail?: string;
    reviewNotes?: string;
    tags?: string[];
    status?: string;
  }
) {
  if (!Number.isInteger(Number(lessonId))) return { success: true }; // client-only item not saved yet
  return write(`/lessons/${encodeURIComponent(String(lessonId))}`, "PUT", updates);
}

/**
 * Server Action: Delete Entity (Subject, Unit, Lesson, Exam)
 */
export async function deleteEntityAction(
  type: "subject" | "course" | "unit" | "lesson" | "exam" | "grade" | "module",
  id: string | number
) {
  if (!Number.isInteger(Number(id)) || type === "grade" || type === "module") {
    return { success: true }; // mock/derived ids: client state handles removal
  }
  return write(`/entities/${type}/${encodeURIComponent(String(id))}`, "DELETE");
}

export async function updateSubjectAction(
  id: string | number,
  updates: { name?: string; code?: string; stream?: string; medium?: string; color?: string }
) {
  if (!Number.isInteger(Number(id))) return { success: true };
  return write(`/subjects/${encodeURIComponent(String(id))}`, "PUT", updates);
}

export async function updateUnitAction(
  id: string | number,
  updates: { name?: string; description?: string; summary?: string; color?: string }
) {
  if (!Number.isInteger(Number(id))) return { success: true };
  return write(`/units/${encodeURIComponent(String(id))}`, "PUT", updates);
}

/**
 * Server Action: Publish Lesson
 */
export async function publishLessonAction(lessonId: string | number) {
  const r = await write(`/lessons/${encodeURIComponent(String(lessonId))}/publish`, "POST");
  safeRevalidatePath("/dashboard/approval");
  return r;
}

/**
 * Server Action: Approve Lesson (approve + publish)
 */
export async function approveLessonAction(lessonId: string | number, _reviewerName?: string) {
  const r = await write(`/lessons/${encodeURIComponent(String(lessonId))}/approve`, "POST");
  safeRevalidatePath("/dashboard/curriculum");
  safeRevalidatePath("/dashboard/approval");
  return r;
}
