import { ContentStatus, TargetDifficulty } from "./index";

export type CurriculumEntityType =
  | "grade"
  | "course"
  | "module"
  | "unit"
  | "lesson"
  | "exam"
  | "stream"
  | "subject"
  | "quiz"
  | "past_paper"
  | "revision_module";

export type LessonContentType =
  | "Video"
  | "Interactive Course"
  | "Technical Guide"
  | "Coding Lab"
  | "Assessment Quiz"
  | "Narrative Chapter";

export type ExamType = "Quiz" | "Unit Test" | "Mid-Term Exam" | "Final Exam";

export interface ResourceAttachment {
  id: string | number;
  title: string;
  url: string;
  type: "PDF" | "document" | "video" | "link" | "slides" | "code";
  size?: string;
  color?: string;
}

export interface LessonNoteItem {
  id: string | number;
  lessonId: string | number;
  sectionType?: string;
  title?: string;
  contentMarkdown: string;
  imageUrl?: string;
  orderIndex?: number;
}

export interface CurriculumExam {
  id: string | number;
  unitId?: string | number;
  moduleId?: string | number; /* UI wrapper - not directly in exams/quizzes DDL table */
  subjectId: string | number;
  gradeId?: string | number; /* UI wrapper - not directly in exams/quizzes DDL table */
  title: string;
  type?: ExamType;
  durationMinutes: number;
  totalMarks?: number; /* UI helper - computed from questions points */
  passingPercentage?: number; /* UI helper */
  questionsCount?: number; /* Computed from questions count */
  status?: ContentStatus;
  author?: string;
  reviewer?: string;
  summary?: string;
  instructions?: string;
  markingSchemeUrl?: string;
  isMock?: boolean;
  sessionNumber?: number;
  releaseDate?: string;
  endDate?: string;
  isVisible?: boolean;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CurriculumLesson {
  id: string | number;
  unitId: string | number;
  moduleId?: string | number; /* UI wrapper - units link directly to subjects in DDL */
  subjectId: string | number;
  gradeId?: string | number; /* UI wrapper - subjects have stream/medium in DDL */
  order: number;
  lessonNumber?: number;
  title: string;
  type: LessonContentType | string;
  instructor?: string;
  author?: string; /* UI helper mapping to instructor */
  authorEmail?: string; /* UI helper */
  videoUrl?: string;
  durationMin?: number;
  targetMinutes?: number; /* UI helper mapping to durationMin */
  isVisible?: boolean;
  isLocked?: boolean;
  status: ContentStatus;

  /* Additional fields preserved for UI with DDL schema comments */
  targetDifficulty?: TargetDifficulty; /* Not in DDL lessons table */
  reviewer?: string; /* Not in DDL lessons table */
  reviewerEmail?: string; /* Not in DDL lessons table */
  reviewNotes?: string; /* Not in DDL lessons table */
  tags?: string[]; /* Not in DDL lessons table */
  viewsCount?: number; /* Not in DDL lessons table */

  summary?: string;
  bodyHtml?: string;
  bodyPreview?: string;
  notes?: LessonNoteItem[];
  resources: ResourceAttachment[];
  keyTakeaways?: string[]; /* Stored in lesson_notes table */
  createdAt: string;
  updatedAt?: string;
}

export interface CurriculumUnit {
  id: string | number;
  moduleId?: string | number; /* UI wrapper - units reference subject_id directly in DDL */
  subjectId: string | number;
  gradeId?: string | number; /* UI wrapper */
  order: number;
  unitNumber?: number;
  name: string;
  code?: string;
  description?: string;
  summary?: string;
  color?: string;

  /* Non-DDL fields commented and preserved for UI */
  difficulty?: TargetDifficulty; /* Not in DDL units table */
  learningCompetencies?: string[]; /* Not in DDL units table */

  lessons: CurriculumLesson[];
  exams: CurriculumExam[];
  createdAt: string;
  updatedAt?: string;
}

export interface CurriculumModule {
  id: string | number;
  subjectId: string | number;
  gradeId?: string | number; /* UI wrapper */
  order: number;
  name: string;
  code?: string;
  description: string;
  estimatedHours?: number; /* Not in DDL schema */
  units: CurriculumUnit[];
  createdAt: string;
  updatedAt?: string;
}

export interface CourseSubject {
  id: string | number;
  gradeId?: string | number; /* UI wrapper */
  name: string;
  code: string;
  stream?: string;
  medium?: string;
  iconName: string;
  icon?: string;
  color?: string;
  colorScheme?: string;
  orderIndex?: number;
  leadEducator?: string; /* UI helper */
  leadEducatorEmail?: string; /* UI helper */
  description?: string;
  modules: CurriculumModule[];
  units?: CurriculumUnit[]; /* Direct DDL mapping */
  createdAt: string;
  updatedAt?: string;
}

export interface StreamCategory {
  id: string;
  name: string;
  code: string;
  stream?: string;
  medium?: string;
  level?: string;
  description: string;
  themeColor: string;
  iconName: string;
  subjects: CourseSubject[];
  createdAt: string;
  updatedAt?: string;
}

/* GradeLevel - Legacy UI wrapper mapped to Stream Category */
export type GradeLevel = StreamCategory;

export type HierarchyViewMode = "drill-down" | "cascade-columns" | "tree-matrix";
