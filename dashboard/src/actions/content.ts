"use server";

import { EducationalContent, ContentStatus, ContentCategory, TargetDifficulty } from "@/types";
import { revalidatePath } from "next/cache";
import { cmsFetch } from "@/lib/strapi";

function revalidateAll() {
  for (const p of ["/dashboard/approval", "/dashboard/content", "/dashboard/curriculum", "/dashboard"]) {
    try {
      revalidatePath(p);
    } catch {
      // outside a request
    }
  }
}

type ContentRow = {
  id: number;
  resourceType?: "lesson" | "quiz";
  quizId?: number;
  legacyId?: number | null;
  title: string;
  lessonType?: string | null;
  instructor?: string | null;
  authorName?: string | null;
  authorEmail?: string | null;
  reviewer?: string | null;
  reviewerEmail?: string | null;
  reviewNotes?: string | null;
  targetDifficulty?: string | null;
  durationMin?: number | null;
  summary?: string | null;
  bodyHtml?: string | null;
  videoUrl?: string | null;
  tags: string[];
  status: ContentStatus;
  unpublishRequested?: boolean;
  unpublishRequestedBy?: string | null;
  unpublishReason?: string | null;
  isHidden?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  unitName?: string | null;
  subjectName?: string | null;
  stream?: string | null;
};

const day = (d?: string | null) => (d ? d.split("T")[0] : "");

/**
 * Server Action: Get all content / approval items (lessons)
 */
export async function getContentItemsAction(): Promise<{
  success: boolean;
  data: EducationalContent[];
  error?: string;
}> {
  const r = await cmsFetch<ContentRow[]>("/content");
  if (!r.success) return { success: false, data: [], error: r.error };

  const data: EducationalContent[] = (r.data || []).map((les) => {
    const subName = les.subjectName || "Subject";
    const unitName = les.unitName || "Unit";
    return {
      id: Number(les.id),
      resourceType: les.resourceType || "lesson",
      quizId: les.quizId,
      legacyId: les.legacyId ?? null,
      title: les.title,
      category: (les.stream as ContentCategory) || "Bio Science",
      type: les.lessonType || "Video Lecture",
      status: les.status,
      unpublishRequested: Boolean(les.unpublishRequested),
      unpublishRequestedBy: les.unpublishRequestedBy || null,
      unpublishReason: les.unpublishReason || null,
      isHidden: Boolean(les.isHidden),
      author: les.authorName || les.instructor || "Instructor",
      authorEmail: les.authorEmail || "",
      reviewer: les.reviewer || "Editorial Board",
      reviewerEmail: les.reviewerEmail || undefined,
      reviewNotes: les.reviewNotes || undefined,
      targetLevel: ((les.targetDifficulty as TargetDifficulty) || "Intermediate"),
      version: "v1.0",
      targetMinutes: les.durationMin || 45,
      summary: les.summary || `${subName} - ${unitName}: ${les.title}`,
      bodyPreview: les.bodyHtml || (les.videoUrl ? `Video Lecture URL: ${les.videoUrl}` : "Interactive Lesson Content"),
      bodyHtml: les.bodyHtml || undefined,
      headerMedia: les.videoUrl ? { type: "video", url: les.videoUrl } : undefined,
      tags: les.tags?.length ? les.tags : [subName, unitName, les.lessonType || "Video"],
      createdAt: day(les.createdAt),
      updatedAt: day(les.updatedAt || les.createdAt),
      publishedAt: les.status === "Published" ? day(les.updatedAt) : undefined,
    };
  });
  return { success: true, data };
}

/**
 * Server Action: Approve and publish a lesson
 */
export async function approveContentAction(id: number, _reviewerName?: string) {
  const r = await cmsFetch(`/lessons/${id}/approve`, { method: "POST" });
  if (r.success) revalidateAll();
  return { success: r.success, error: r.error };
}

/**
 * Server Action: Request changes on a lesson
 */
export async function requestContentRevisionAction(id: number, notes: string, _reviewerName?: string) {
  const r = await cmsFetch(`/lessons/${id}/request-revision`, { method: "POST", body: { notes } });
  if (r.success) revalidateAll();
  return { success: r.success, error: r.error };
}

/**
 * Server Action: Publish a lesson
 */
export async function publishContentAction(id: number) {
  const r = await cmsFetch(`/lessons/${id}/publish`, { method: "POST" });
  if (r.success) revalidateAll();
  return { success: r.success, error: r.error };
}

export async function requestUnpublishLessonAction(id: number | string, reason?: string) {
  const r = await cmsFetch(`/lessons/${encodeURIComponent(String(id))}/request-unpublish`, {
    method: "POST",
    body: { reason: reason || "" },
  });
  if (r.success) revalidateAll();
  return { success: r.success, error: r.error };
}

export async function resolveUnpublishLessonAction(id: number | string, approve: boolean) {
  const r = await cmsFetch(`/lessons/${encodeURIComponent(String(id))}/approve-unpublish`, {
    method: "POST",
    body: { approve },
  });
  if (r.success) revalidateAll();
  return { success: r.success, error: r.error };
}

export async function setLessonHiddenAction(id: number | string, hidden: boolean) {
  const r = await cmsFetch(`/lessons/${encodeURIComponent(String(id))}/hide`, {
    method: "POST",
    body: { hidden },
  });
  if (r.success) revalidateAll();
  return { success: r.success, error: r.error };
}
