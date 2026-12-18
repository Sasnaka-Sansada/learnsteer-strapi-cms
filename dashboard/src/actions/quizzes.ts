"use server";

import { revalidatePath } from "next/cache";
import { cmsFetch } from "@/lib/strapi";

export interface QuizOptionItem {
  id?: number;
  questionId?: number;
  text: string;
  imageUrl?: string | null;
  isCorrect: boolean;
}

export interface QuizQuestionItem {
  id?: number;
  quizId?: number;
  type: "mcq" | "essay" | "short_answer";
  textMarkdown: string;
  imageUrl?: string | null;
  explanation?: string;
  wiwaranaImageUrl?: string | null;
  unitName?: string | null;
  points: number;
  orderIndex: number;
  options: QuizOptionItem[];
}

export interface QuizItem {
  id: number;
  documentId?: string;
  legacyId?: number | null;
  title: string;
  description?: string;
  authorName?: string | null;
  authorEmail?: string | null;
  wiwarana?: string;
  wiwaranaUrl?: string | null;
  medium?: string;
  subjectId: number | null;
  unitId: number | null;
  isMock: boolean;
  durationMin: number;
  targetDifficulty?: "Beginner" | "Intermediate" | "Advanced";
  isVisible: boolean;
  unpublishRequested?: boolean;
  unpublishRequestedBy?: string | null;
  unpublishReason?: string | null;
  isHidden?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  questionCount?: number;
  hasWiwarana?: boolean;
  questions: QuizQuestionItem[];
}

function safeRevalidate(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // ignore outside request context
  }
}

export async function getQuizzesAction(): Promise<{
  success: boolean;
  data?: QuizItem[];
  error?: string;
}> {
  const r = await cmsFetch<QuizItem[]>("/quizzes");
  return r.success ? { success: true, data: r.data || [] } : { success: false, error: r.error };
}

export async function getQuizzesSummaryAction(): Promise<{
  success: boolean;
  data?: QuizItem[];
  error?: string;
}> {
  const r = await cmsFetch<QuizItem[]>("/quizzes?summary=true");
  return r.success ? { success: true, data: r.data || [] } : { success: false, error: r.error };
}

export async function getQuizByIdAction(id: number | string): Promise<{
  success: boolean;
  data?: QuizItem;
  error?: string;
}> {
  const r = await cmsFetch<QuizItem>(`/quizzes/${encodeURIComponent(String(id))}`);
  return r.success && r.data ? { success: true, data: r.data } : { success: false, error: r.error };
}

export async function createQuizAction(input: {
  title: string;
  summary?: string;
  wiwarana?: string;
  wiwaranaUrl?: string | null;
  subjectId?: number | string;
  unitId?: number | string;
  durationMinutes?: number;
  targetDifficulty?: "Beginner" | "Intermediate" | "Advanced";
  type?: string;
  status?: string;
}) {
  const r = await cmsFetch<{ id: number; documentId: string; title: string }>("/quizzes", {
    method: "POST",
    body: input,
  });
  if (r.success) {
    safeRevalidate("/dashboard/quizzes");
    safeRevalidate("/dashboard/content");
  }
  return r.success ? { success: true, data: r.data } : { success: false, error: r.error };
}

export async function updateQuizAction(
  id: number | string,
  input: {
    title?: string;
    description?: string;
    authorName?: string;
    wiwarana?: string;
    wiwaranaUrl?: string | null;
    durationMin?: number;
    targetDifficulty?: "Beginner" | "Intermediate" | "Advanced";
    isMock?: boolean;
    unitId?: number | string | null;
    publish?: boolean;
    questions?: Array<{
      type: "mcq" | "essay" | "short_answer";
      text: string;
      explanation?: string;
      imageUrl?: string | null;
      wiwaranaImageUrl?: string | null;
      unitName?: string | null;
      points?: number;
      options?: Array<{
        text: string;
        imageUrl?: string | null;
        isCorrect: boolean;
      }>;
    }>;
  }
) {
  const r = await cmsFetch<{ id: number; isVisible: boolean }>(`/quizzes/${encodeURIComponent(String(id))}`, {
    method: "PUT",
    body: input,
  });
  if (r.success) {
    safeRevalidate("/dashboard/quizzes");
    safeRevalidate("/dashboard/content");
  }
  return r.success ? { success: true, data: r.data } : { success: false, error: r.error };
}

export async function requestUnpublishQuizAction(id: number | string, reason?: string) {
  const r = await cmsFetch(`/quizzes/${encodeURIComponent(String(id))}/request-unpublish`, {
    method: "POST",
    body: { reason: reason || "" },
  });
  if (r.success) {
    safeRevalidate("/dashboard/quizzes");
    safeRevalidate("/dashboard/content");
    safeRevalidate("/dashboard");
  }
  return r.success ? { success: true } : { success: false, error: r.error };
}

export async function resolveUnpublishQuizAction(id: number | string, approve: boolean) {
  const r = await cmsFetch(`/quizzes/${encodeURIComponent(String(id))}/approve-unpublish`, {
    method: "POST",
    body: { approve },
  });
  if (r.success) {
    safeRevalidate("/dashboard/quizzes");
    safeRevalidate("/dashboard/content");
    safeRevalidate("/dashboard");
  }
  return r.success ? { success: true } : { success: false, error: r.error };
}

export async function setQuizHiddenAction(id: number | string, hidden: boolean) {
  const r = await cmsFetch(`/quizzes/${encodeURIComponent(String(id))}/hide`, {
    method: "POST",
    body: { hidden },
  });
  if (r.success) {
    safeRevalidate("/dashboard/quizzes");
    safeRevalidate("/dashboard/content");
    safeRevalidate("/dashboard");
  }
  return r.success ? { success: true } : { success: false, error: r.error };
}

export async function deleteQuizAction(id: number | string) {
  const r = await cmsFetch<unknown>(`/entities/exam/${encodeURIComponent(String(id))}`, {
    method: "DELETE",
  });
  if (r.success) {
    safeRevalidate("/dashboard/quizzes");
    safeRevalidate("/dashboard/content");
  }
  return r.success ? { success: true } : { success: false, error: r.error };
}
