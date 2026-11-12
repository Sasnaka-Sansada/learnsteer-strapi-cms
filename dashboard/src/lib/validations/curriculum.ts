import { z } from "zod";
import { ContentStatusSchema, TargetDifficultySchema } from "./index";

// ==========================================================
// DDL Schema Validations (PostgreSQL Database Entities)
// ==========================================================

export const SubjectSchema = z.object({
  name: z.string().min(2, "Subject name must be at least 2 characters"),
  code: z.string().min(2, "Subject code is required (e.g. PHY-AL)"),
  stream: z.string().min(2, "Academic stream is required (e.g. Physical Science)"),
  medium: z.string().default("Sinhala"),
  icon: z.string().optional(),
  color: z.string().optional(),
  orderIndex: z.coerce.number().default(0),
});
export type SubjectInput = z.infer<typeof SubjectSchema>;

export const UnitSchema = z.object({
  subjectId: z.coerce.number().min(1, "Subject is required"),
  unitNumber: z.coerce.number().min(1, "Unit number is required"),
  name: z.string().min(2, "Unit name must be at least 2 characters"),
  description: z.string().optional(),
  color: z.string().default("#059669"),
  orderIndex: z.coerce.number().default(0),
});
export type UnitInput = z.infer<typeof UnitSchema>;

export const LessonSchema = z.object({
  unitId: z.coerce.number().min(1, "Unit is required"),
  lessonNumber: z.coerce.number().min(1, "Lesson number is required"),
  title: z.string().min(3, "Lesson title must be at least 3 characters"),
  instructor: z.string().optional(),
  videoUrl: z.string().url("Valid video URL required"),
  durationMin: z.coerce.number().default(0),
  lessonType: z.string().default("Video"),
  isVisible: z.boolean().default(true),
  isLocked: z.boolean().default(false),
  orderIndex: z.coerce.number().default(0),
});
export type LessonInput = z.infer<typeof LessonSchema>;

export const LessonNoteSchema = z.object({
  lessonId: z.coerce.number().min(1),
  sectionType: z.string().default("text"),
  title: z.string().optional(),
  contentMarkdown: z.string().min(1, "Markdown content required"),
  imageUrl: z.string().url().optional(),
  orderIndex: z.coerce.number().default(0),
});
export type LessonNoteInput = z.infer<typeof LessonNoteSchema>;

export const LessonResourceSchema = z.object({
  lessonId: z.coerce.number().min(1),
  title: z.string().min(2),
  fileUrl: z.string().url(),
  fileType: z.string().default("PDF"),
  fileSize: z.string().optional(),
  color: z.string().optional(),
});
export type LessonResourceInput = z.infer<typeof LessonResourceSchema>;

// ==========================================================
// UI Form Schemas (Aligned with Master DDL)
// ==========================================================

export const CourseFormSchema = z.object({
  gradeId: z.string().min(1, "Please select a grade/stream tier"),
  name: z.string().min(2, "Subject/Course name must be at least 2 characters"),
  code: z.string().min(2, "Subject code is required (e.g. PHY-12)"),
  leadEducator: z.string().optional(),
  description: z.string().min(10, "Please provide a detailed course description"),
  colorScheme: z.string().default("indigo"),
  iconName: z.string().default("BookOpen"),
});
export type CourseFormInput = z.infer<typeof CourseFormSchema>;

export const ModuleFormSchema = z.object({
  gradeId: z.string().min(1, "Grade is required"),
  subjectId: z.string().min(1, "Subject/Course is required"),
  name: z.string().min(2, "Module title must be at least 2 characters"),
  code: z.string().optional(),
  order: z.coerce.number().min(1).default(1),
  estimatedHours: z.coerce.number().min(1, "Estimated hours required").default(20),
  description: z.string().min(10, "Module description is required"),
});
export type ModuleFormInput = z.infer<typeof ModuleFormSchema>;

export const UnitFormSchema = z.object({
  gradeId: z.string().optional(),
  subjectId: z.string().min(1, "Subject is required"),
  moduleId: z.string().optional(),
  name: z.string().min(2, "Unit title must be at least 2 characters"),
  code: z.string().optional(),
  order: z.coerce.number().min(1).default(1),
  difficulty: TargetDifficultySchema.default("Intermediate"),
  summary: z.string().min(5, "Unit summary / description is required"),
  learningCompetencies: z.array(z.string()).default([]),
});
export type UnitFormInput = z.infer<typeof UnitFormSchema>;

export const LessonContentTypeSchema = z.enum([
  "Video",
  "Interactive Course",
  "Technical Guide",
  "Coding Lab",
  "Assessment Quiz",
  "Narrative Chapter",
]);

export const LessonFormSchema = z.object({
  gradeId: z.string().optional(),
  subjectId: z.string().optional(),
  moduleId: z.string().optional(),
  unitId: z.string().min(1, "Unit is required"),
  title: z.string().min(3, "Lesson title must be at least 3 characters"),
  type: LessonContentTypeSchema.default("Video"),
  targetMinutes: z.coerce.number().min(1, "Target minutes must be at least 1").default(45),
  targetDifficulty: TargetDifficultySchema.default("Intermediate"),
  status: ContentStatusSchema.default("Draft"),
  reviewer: z.string().optional(),
  instructor: z.string().optional(),
  videoUrl: z.string().optional().default("https://www.youtube.com"),
  summary: z.string().min(5, "Lesson summary is required"),
  bodyHtml: z.string().optional(),
  keyTakeaways: z.array(z.string()).default([]),
  tags: z.array(z.string()).default(["Physics", "Mechanics"]),
});
export type LessonFormInput = z.infer<typeof LessonFormSchema>;

export const ExamTypeSchema = z.enum(["Quiz", "Unit Test", "Mid-Term Exam", "Final Exam"]);

export const ExamFormSchema = z.object({
  gradeId: z.string().optional(),
  subjectId: z.string().optional(),
  moduleId: z.string().optional(),
  unitId: z.string().optional(),
  title: z.string().min(3, "Exam title must be at least 3 characters"),
  type: ExamTypeSchema.default("Unit Test"),
  durationMinutes: z.coerce.number().min(5, "Minimum 5 minutes").default(60),
  totalMarks: z.coerce.number().min(10).default(100),
  passingPercentage: z.coerce.number().min(1).max(100).default(60),
  questionsCount: z.coerce.number().min(1).default(20),
  reviewer: z.string().optional(),
  summary: z.string().min(5, "Exam syllabus / summary is required"),
  status: ContentStatusSchema.default("Draft"),
});
export type ExamFormInput = z.infer<typeof ExamFormSchema>;
