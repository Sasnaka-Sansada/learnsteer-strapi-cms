import type { Core } from '@strapi/strapi';
import { errors } from '@strapi/utils';
import { CACHE_KEYS, cacheWrap, invalidateCurriculumCache } from './cache';
import { sendLoggedEmail } from './mail';
import { workflowEmail } from './templates';
import {
  AdminUserRow,
  CmsSession,
  canApproveContent,
  canDirectlyEdit,
  displayName,
  getProfiles,
  permissionsFor,
  roleOf,
} from './users';

/**
 * Data access for the LearnSteer dashboard. Reads go through the query engine
 * (fast, one query per type); every write goes through the Document Service so
 * the PDF rule, the review workflow and the student-platform sync all apply.
 *
 * Ids: the dashboard uses numeric ids. For subjects/units (no draft & publish)
 * that is the row id. For lessons and quizzes it is the id of the DRAFT row,
 * which stays the same across publishes (the published row is recreated).
 */

const LESSON = 'api::lesson.lesson';
const QUIZ = 'api::quiz.quiz';
const SUBJECT = 'api::subject.subject';
const UNIT = 'api::unit.unit';

type Row = Record<string, any>;

export type UiStatus = 'Draft' | 'Pending Review' | 'Approved' | 'Published' | 'Needs Revision';

export function lessonStatus(reviewStatus: string | null | undefined, published: boolean): UiStatus {
  if (reviewStatus === 'in_review') return 'Pending Review';
  if (reviewStatus === 'changes_requested') return 'Needs Revision';
  if (published) return 'Published';
  if (reviewStatus === 'approved') return 'Approved';
  return 'Draft';
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '-');
const iso = (d: unknown) => (d ? new Date(d as string).toISOString() : null);

function publicUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//.test(url)) return url;
  const base = (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 1337}`).replace(/\/$/, '');
  return `${base}${url}`;
}

async function publishedDocIds(strapi: Core.Strapi, uid: string): Promise<Set<string>> {
  const rows = (await strapi.db.query(uid as any).findMany({
    where: { publishedAt: { $notNull: true } },
    select: ['documentId'],
  })) as Row[];
  return new Set(rows.map((r) => r.documentId));
}

async function draftRow(strapi: Core.Strapi, uid: string, id: number | string, populate?: any): Promise<Row> {
  const n = Number(id);
  if (!Number.isInteger(n)) throw new errors.NotFoundError('Not found');
  const any = (await strapi.db.query(uid as any).findOne({ where: { id: n }, select: ['documentId'] })) as Row | null;
  if (!any) throw new errors.NotFoundError('Not found');
  const draft = (await strapi.db.query(uid as any).findOne({
    where: { documentId: any.documentId, publishedAt: null },
    populate,
  })) as Row | null;
  if (!draft) throw new errors.NotFoundError('Not found');
  return draft;
}

function mapLesson(l: Row, published: boolean) {
  const notes = [...(l.notes || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return {
    id: l.id,
    documentId: l.documentId,
    unitId: l.unit?.id ?? null,
    lessonNumber: l.lessonNumber,
    title: l.title,
    instructor: l.instructor,
    authorName: l.authorName,
    authorEmail: l.authorEmail,
    videoUrl: l.videoUrl,
    durationMin: l.durationMin,
    lessonType: l.lessonType,
    isVisible: published,
    isLocked: !!l.isLocked,
    orderIndex: l.order ?? 0,
    summary: l.summary,
    bodyHtml: l.bodyHtml,
    targetDifficulty: l.targetDifficulty,
    reviewer: l.reviewer,
    reviewerEmail: l.reviewerEmail,
    reviewNotes: l.reviewNotes,
    tags: Array.isArray(l.tags) ? l.tags : [],
    reviewStatus: l.reviewStatus,
    status: lessonStatus(l.reviewStatus, published),
    unpublishRequested: Boolean(l.unpublishRequested),
    unpublishRequestedBy: l.unpublishRequestedBy || null,
    unpublishReason: l.unpublishReason || null,
    isHidden: Boolean(l.isHidden),
    createdAt: iso(l.createdAt),
    updatedAt: iso(l.updatedAt),
    notes: notes.map((n) => ({
      id: n.id,
      lessonId: l.id,
      sectionType: n.sectionType || 'text',
      title: n.title || '',
      contentMarkdown: n.content || '',
      imageUrl: publicUrl(n.image?.url) || n.imageUrl || null,
      orderIndex: n.order ?? 0,
    })),
    resources: (l.resources || []).map((r: Row) => ({
      id: r.id,
      title: r.title,
      fileUrl: publicUrl(r.file?.url) || r.externalUrl || '',
      fileType: r.fileType || (r.file?.ext ? String(r.file.ext).replace('.', '').toUpperCase() : 'PDF'),
      fileSize: r.fileSize || (r.file?.size ? `${Math.round(r.file.size)} KB` : null),
      color: r.color,
    })),
  };
}

function mapQuiz(q: Row, published: boolean) {
  return {
    id: q.id,
    documentId: q.documentId,
    legacyId: q.legacyId ?? null,
    title: q.title,
    description: q.description,
    authorName: q.authorName || null,
    authorEmail: q.authorEmail || null,
    medium: q.medium,
    stream: q.streams,
    subjectId: q.subject?.id ?? null,
    unitId: q.unit?.id ?? null,
    isMock: !!q.isMock,
    sessionNumber: q.sessionNumber,
    durationMin: q.durationMin,
    targetDifficulty: q.targetDifficulty || 'Intermediate',
    releaseDate: iso(q.releaseDate),
    endDate: iso(q.endDate),
    markingSchemeUrl: publicUrl(q.markingScheme?.url) || q.markingSchemeUrl || null,
    wiwarana: q.wiwarana || '',
    wiwaranaUrl: publicUrl(q.wiwaranaPdf?.url) || q.wiwaranaUrl || null,
    isVisible: published,
    unpublishRequested: Boolean(q.unpublishRequested),
    unpublishRequestedBy: q.unpublishRequestedBy || null,
    unpublishReason: q.unpublishReason || null,
    isHidden: Boolean(q.isHidden),
    createdAt: iso(q.createdAt),
    updatedAt: iso(q.updatedAt),
  };
}

/** Subjects -> units -> lessons (+ notes, resources) and quizzes, in the shape the dashboard expects. */
export async function getHierarchy(strapi: Core.Strapi) {
  return cacheWrap(CACHE_KEYS.HIERARCHY, 60, async () => {
  const [subjects, units, lessons, quizzes, pubLessons, pubQuizzes] = await Promise.all([
    strapi.db.query(SUBJECT).findMany({ orderBy: [{ order: 'asc' }, { name: 'asc' }] }) as Promise<Row[]>,
    strapi.db.query(UNIT).findMany({
      orderBy: [{ order: 'asc' }, { unitNumber: 'asc' }],
      populate: { subject: { select: ['id'] } },
    }) as Promise<Row[]>,
    strapi.db.query(LESSON).findMany({
      where: { publishedAt: null },
      orderBy: [{ order: 'asc' }, { lessonNumber: 'asc' }],
      populate: { unit: { select: ['id'] }, notes: { populate: ['image'] }, resources: { populate: ['file'] } },
    }) as Promise<Row[]>,
    strapi.db.query(QUIZ).findMany({
      where: { publishedAt: null },
      orderBy: [{ createdAt: 'desc' }],
      populate: { unit: { select: ['id'] }, subject: { select: ['id'] }, markingScheme: true, wiwaranaPdf: true },
    }) as Promise<Row[]>,
    publishedDocIds(strapi, LESSON),
    publishedDocIds(strapi, QUIZ),
  ]);

  const lessonsByUnit = new Map<number, Row[]>();
  for (const l of lessons) {
    if (l.isDeleted) continue;
    const uid = l.unit?.id;
    if (!uid) continue;
    if (!lessonsByUnit.has(uid)) lessonsByUnit.set(uid, []);
    lessonsByUnit.get(uid)!.push(mapLesson(l, pubLessons.has(l.documentId)));
  }
  const quizzesByUnit = new Map<number, Row[]>();
  for (const q of quizzes) {
    if (q.isDeleted) continue;
    const uid = q.unit?.id;
    if (!uid) continue;
    if (!quizzesByUnit.has(uid)) quizzesByUnit.set(uid, []);
    quizzesByUnit.get(uid)!.push(mapQuiz(q, pubQuizzes.has(q.documentId)));
  }
  const unitsBySubject = new Map<number, Row[]>();
  for (const u of units) {
    const sid = u.subject?.id;
    if (!sid) continue;
    if (!unitsBySubject.has(sid)) unitsBySubject.set(sid, []);
    unitsBySubject.get(sid)!.push({
      id: u.id,
      subjectId: sid,
      unitNumber: u.unitNumber,
      name: u.name,
      description: u.description,
      color: u.color,
      orderIndex: u.order ?? 0,
      createdAt: iso(u.createdAt),
      lessons: lessonsByUnit.get(u.id) || [],
      quizzes: quizzesByUnit.get(u.id) || [],
    });
  }

  return subjects.map((s) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    stream: s.stream,
    medium: s.medium,
    icon: s.icon,
    color: s.color,
    orderIndex: s.order ?? 0,
    createdAt: iso(s.createdAt),
    units: unitsBySubject.get(s.id) || [],
  }));
  });
}

/** Lessons & Quizzes with their unit and subject, newest first (common Dashboard & Approval pages). */
export async function getContentItems(strapi: Core.Strapi) {
  return cacheWrap(CACHE_KEYS.CONTENT_ITEMS, 60, async () => {
    const [lessons, pubLessons, quizzes, pubQuizzes] = await Promise.all([
      strapi.db.query(LESSON).findMany({
        where: { publishedAt: null },
        orderBy: [{ createdAt: 'desc' }],
        populate: { unit: { populate: { subject: true } }, notes: true },
      }) as Promise<Row[]>,
      publishedDocIds(strapi, LESSON),
      strapi.db.query(QUIZ).findMany({
        where: { publishedAt: null },
        orderBy: [{ createdAt: 'desc' }],
        populate: { unit: { populate: { subject: true } }, subject: true },
      }) as Promise<Row[]>,
      publishedDocIds(strapi, QUIZ),
    ]);

    const lessonItems = lessons
      .filter((l) => !l.isDeleted)
      .map((l) => {
      const published = pubLessons.has(l.documentId);
      const firstNote = [...(l.notes || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))[0];
      return {
        id: l.id,
        resourceType: 'lesson' as const,
        title: l.title,
        lessonType: l.lessonType,
        instructor: l.instructor,
        authorName: l.authorName,
        authorEmail: l.authorEmail,
        reviewer: l.reviewer,
        reviewerEmail: l.reviewerEmail,
        reviewNotes: l.reviewNotes,
        targetDifficulty: l.targetDifficulty,
        durationMin: l.durationMin,
        summary: l.summary,
        bodyHtml: l.bodyHtml || firstNote?.content || null,
        videoUrl: l.videoUrl,
        tags: Array.isArray(l.tags) ? l.tags : [],
        status: lessonStatus(l.reviewStatus, published),
        isVisible: published,
        unpublishRequested: Boolean(l.unpublishRequested),
        unpublishRequestedBy: l.unpublishRequestedBy || null,
        unpublishReason: l.unpublishReason || null,
        isHidden: Boolean(l.isHidden),
        createdAt: iso(l.createdAt),
        updatedAt: iso(l.updatedAt),
        unitName: l.unit?.name ?? null,
        subjectName: l.unit?.subject?.name ?? null,
        stream: l.unit?.subject?.stream ?? null,
      };
    });

    const quizItems = quizzes
      .filter((q) => !q.isDeleted)
      .map((q) => {
      const published = pubQuizzes.has(q.documentId);
      return {
        id: 1000000 + Number(q.id),
        quizId: q.id,
        legacyId: q.legacyId ?? null,
        resourceType: 'quiz' as const,
        title: q.title,
        lessonType: q.isMock ? 'Mock Exam' : 'Quiz',
        instructor: q.authorName || null,
        authorName: q.authorName || 'CMS Staff',
        authorEmail: q.authorEmail || null,
        reviewer: null,
        reviewerEmail: null,
        reviewNotes: null,
        targetDifficulty: q.targetDifficulty || 'Intermediate',
        durationMin: q.durationMin || 0,
        summary: q.description || '',
        bodyHtml: null,
        videoUrl: null,
        tags: [],
        status: (published ? 'Published' : 'Draft') as UiStatus,
        isVisible: published,
        unpublishRequested: Boolean(q.unpublishRequested),
        unpublishRequestedBy: q.unpublishRequestedBy || null,
        unpublishReason: q.unpublishReason || null,
        isHidden: Boolean(q.isHidden),
        createdAt: iso(q.createdAt),
        updatedAt: iso(q.updatedAt),
        unitName: q.unit?.name ?? null,
        subjectName: q.unit?.subject?.name ?? q.subject?.name ?? null,
        stream: q.unit?.subject?.stream ?? q.subject?.stream ?? null,
      };
    });

    return [...lessonItems, ...quizItems].sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  });
}

function mapQuizQuestions(q: Row) {
  return [...(q.questions || [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((qq: Row) => ({
      id: qq.id,
      quizId: q.id,
      type: qq.type,
      textMarkdown: qq.text,
      imageUrl: publicUrl(qq.image?.url) || qq.imageUrl || null,
      explanation: qq.explanation || '',
      wiwaranaImageUrl: publicUrl(qq.wiwaranaImage?.url) || qq.wiwaranaImageUrl || null,
      unitName: qq.unitName,
      points: qq.points,
      orderIndex: qq.order ?? 0,
      options: (qq.options || []).map((o: Row) => ({
        id: o.id,
        questionId: qq.id,
        text: o.text,
        imageUrl: o.imageUrl,
        isCorrect: !!o.isCorrect,
      })),
    }));
}

/** Lightweight quiz list (omits nested questions/options/media) for fast sidebar & dashboard rendering. */
export async function getQuizzesSummary(strapi: Core.Strapi) {
  return cacheWrap(CACHE_KEYS.QUIZZES_SUMMARY, 60, async () => {
    const [quizzes, pub] = await Promise.all([
      strapi.db.query(QUIZ).findMany({
        where: { publishedAt: null },
        orderBy: [{ createdAt: 'desc' }],
        populate: {
          subject: { select: ['id'] },
          unit: { select: ['id'] },
          markingScheme: true,
          wiwaranaPdf: true,
          questions: { select: ['id', 'explanation', 'wiwaranaImageUrl'] },
        },
      }) as Promise<Row[]>,
      publishedDocIds(strapi, QUIZ),
    ]);
    return quizzes
      .filter((q) => !q.isDeleted)
      .map((q) => {
      const qs = Array.isArray(q.questions) ? q.questions : [];
      const mapped = mapQuiz(q, pub.has(q.documentId));
      return {
        ...mapped,
        questionCount: qs.length,
        hasWiwarana: Boolean(
          mapped.wiwarana ||
            mapped.wiwaranaUrl ||
            qs.some((qq: Row) => Boolean(qq.explanation || qq.wiwaranaImageUrl))
        ),
        questions: [],
      };
    });
  });
}

/** Single full quiz with all nested questions, options, and media (loaded on-demand when clicked). */
export async function getQuizById(strapi: Core.Strapi, id: number | string) {
  const n = Number(id);
  if (!Number.isInteger(n)) throw new errors.NotFoundError('Quiz not found');
  return cacheWrap(`${CACHE_KEYS.QUIZ_PREFIX}${n}`, 60, async () => {
    const draft = await draftRow(strapi, QUIZ, n, {
      subject: { select: ['id'] },
      unit: { select: ['id'] },
      markingScheme: true,
      wiwaranaPdf: true,
      questions: { populate: { image: true, wiwaranaImage: true, options: true } },
    });
    if (draft.isDeleted) throw new errors.NotFoundError('Quiz not found');
    const pub = await isPublished(strapi, QUIZ, draft.documentId);
    const questions = mapQuizQuestions(draft);
    const mapped = mapQuiz(draft, pub);
    return {
      ...mapped,
      questionCount: questions.length,
      hasWiwarana: Boolean(
        mapped.wiwarana ||
          mapped.wiwaranaUrl ||
          questions.some((qq: Row) => Boolean(qq.explanation || qq.wiwaranaImageUrl))
      ),
      questions,
    };
  });
}

export async function getQuizzes(strapi: Core.Strapi) {
  return cacheWrap(CACHE_KEYS.QUIZZES, 60, async () => {
    const [quizzes, pub] = await Promise.all([
      strapi.db.query(QUIZ).findMany({
        where: { publishedAt: null },
        orderBy: [{ createdAt: 'desc' }],
        populate: {
          subject: { select: ['id'] },
          unit: { select: ['id'] },
          markingScheme: true,
          wiwaranaPdf: true,
          questions: { populate: { image: true, wiwaranaImage: true, options: true } },
        },
      }) as Promise<Row[]>,
      publishedDocIds(strapi, QUIZ),
    ]);
    return quizzes
      .filter((q) => !q.isDeleted)
      .map((q) => {
      const questions = mapQuizQuestions(q);
      const mapped = mapQuiz(q, pub.has(q.documentId));
      return {
        ...mapped,
        questionCount: questions.length,
        hasWiwarana: Boolean(
          mapped.wiwarana ||
            mapped.wiwaranaUrl ||
            questions.some((qq: Row) => Boolean(qq.explanation || qq.wiwaranaImageUrl))
        ),
        questions,
      };
    });
  });
}

// --------------------------------------------------------------------------
// Writes
// --------------------------------------------------------------------------

function forbid(msg = 'You do not have permission to perform this action.'): never {
  throw new errors.ForbiddenError(msg);
}

async function streamForGrade(strapi: Core.Strapi, gradeId?: string): Promise<string> {
  if (gradeId && String(gradeId).startsWith('stream-')) {
    const rows = (await strapi.db.query(SUBJECT).findMany({ select: ['stream'] })) as Row[];
    const match = rows.find((r) => `stream-${slug(r.stream || '')}` === gradeId);
    if (match) return match.stream;
  }
  return 'Bio Science';
}

export async function createSubject(strapi: Core.Strapi, s: CmsSession, input: Row) {
  if (!canDirectlyEdit(s)) forbid();
  const stream = input.stream || (await streamForGrade(strapi, input.gradeId));
  const doc = await strapi.documents(SUBJECT).create({
    data: {
      name: String(input.name || '').trim(),
      code: String(input.code || '').toUpperCase(),
      stream,
      medium: ['Sinhala', 'English', 'Tamil'].includes(input.medium) ? input.medium : 'Sinhala',
      icon: input.iconName || 'BookOpen',
      color: input.colorScheme || 'blue',
    } as any,
  });
  await invalidateCurriculumCache();
  return { id: doc.id, documentId: doc.documentId, name: doc.name, code: doc.code, stream };
}

export async function updateSubject(strapi: Core.Strapi, s: CmsSession, id: number | string, input: Row) {
  if (!canDirectlyEdit(s)) forbid();
  const n = Number(id);
  if (!Number.isInteger(n)) throw new errors.NotFoundError('Subject not found');
  const existing = (await strapi.db.query(SUBJECT).findOne({ where: { id: n } })) as Row | null;
  if (!existing) throw new errors.NotFoundError('Subject not found');
  const data: Row = {};
  if (input.name !== undefined) {
    const name = String(input.name || '').trim();
    if (!name) throw new errors.ValidationError('Subject name is required.');
    data.name = name;
  }
  if (input.code !== undefined) data.code = String(input.code || '').trim().toUpperCase();
  if (input.stream !== undefined) data.stream = String(input.stream || '').trim();
  if (input.medium !== undefined && ['Sinhala', 'English', 'Tamil'].includes(input.medium)) data.medium = input.medium;
  if (input.color !== undefined) data.color = String(input.color || '').trim();
  if (Object.keys(data).length > 0) {
    await strapi.documents(SUBJECT).update({ documentId: existing.documentId, data: data as any });
  }
  await invalidateCurriculumCache();
  return { id: existing.id, documentId: existing.documentId, ...data };
}

export async function createUnit(strapi: Core.Strapi, s: CmsSession, input: Row) {
  if (!canDirectlyEdit(s)) forbid();
  const subject = (await strapi.db.query(SUBJECT).findOne({ where: { id: Number(input.subjectId) } })) as Row | null;
  if (!subject) throw new errors.ValidationError('Subject not found.');
  const unitNum = Number(input.order) || 1;
  const doc = await strapi.documents(UNIT).create({
    data: {
      subject: subject.documentId,
      unitNumber: unitNum,
      name: String(input.name || '').trim(),
      description: input.summary || input.description || '',
      color: input.color || '#059669',
      order: unitNum,
    } as any,
  });
  await invalidateCurriculumCache();
  return { id: doc.id, documentId: doc.documentId, name: doc.name, unitNumber: unitNum };
}

export async function updateUnit(strapi: Core.Strapi, s: CmsSession, id: number | string, input: Row) {
  if (!canDirectlyEdit(s)) forbid();
  const n = Number(id);
  if (!Number.isInteger(n)) throw new errors.NotFoundError('Unit not found');
  const existing = (await strapi.db.query(UNIT).findOne({ where: { id: n } })) as Row | null;
  if (!existing) throw new errors.NotFoundError('Unit not found');
  const data: Row = {};
  if (input.name !== undefined) {
    const name = String(input.name || '').trim();
    if (!name) throw new errors.ValidationError('Unit name is required.');
    data.name = name;
  }
  if (input.description !== undefined || input.summary !== undefined) {
    data.description = String(input.description ?? input.summary ?? '').trim();
  }
  if (input.color !== undefined) data.color = String(input.color || '').trim();
  if (Object.keys(data).length > 0) {
    await strapi.documents(UNIT).update({ documentId: existing.documentId, data: data as any });
  }
  await invalidateCurriculumCache();
  return { id: existing.id, documentId: existing.documentId, ...data };
}

/** Old UI status -> Strapi reviewStatus + whether it should be live. */
function targetFor(status?: string): { reviewStatus?: string; publish?: boolean } {
  switch (status) {
    case 'Pending Review':
      return { reviewStatus: 'in_review' };
    case 'Needs Revision':
      return { reviewStatus: 'changes_requested', publish: false };
    case 'Approved':
      return { reviewStatus: 'approved' };
    case 'Published':
      return { reviewStatus: 'approved', publish: true };
    case 'Draft':
      return { reviewStatus: 'draft', publish: false };
    default:
      return {};
  }
}

const CONTENT_FIELDS = ['title', 'instructor', 'videoUrl', 'durationMin', 'lessonType', 'summary', 'bodyHtml', 'targetDifficulty', 'tags'];

function lessonData(u: Row): Row {
  const d: Row = {};
  if (u.title !== undefined) d.title = u.title;
  if (u.instructor !== undefined) d.instructor = u.instructor;
  if (u.authorEmail !== undefined) d.authorEmail = u.authorEmail || null;
  if (u.videoUrl !== undefined) d.videoUrl = u.videoUrl;
  const dur = u.durationMin ?? u.targetMinutes;
  if (dur !== undefined) d.durationMin = Number(dur) || 0;
  const type = u.lessonType || u.type;
  if (type !== undefined) d.lessonType = type;
  if (u.isLocked !== undefined) d.isLocked = !!u.isLocked;
  if (u.summary !== undefined) d.summary = u.summary;
  if (u.bodyHtml !== undefined) d.bodyHtml = u.bodyHtml;
  if (u.targetDifficulty !== undefined && ['Beginner', 'Intermediate', 'Advanced'].includes(u.targetDifficulty)) {
    d.targetDifficulty = u.targetDifficulty;
  }
  if (u.reviewNotes !== undefined) d.reviewNotes = u.reviewNotes;
  if (u.tags !== undefined) d.tags = Array.isArray(u.tags) ? u.tags : [];
  return d;
}

/** Index of the note section that mirrors bodyHtml ("Lesson Content"); the rest are sub-topics. */
function bodyNoteIndex(notes: Row[]): number {
  const named = notes.findIndex((n) => n.sectionType === 'html' && n.title === 'Lesson Content');
  return named >= 0 ? named : notes.findIndex((n) => n.sectionType === 'html');
}

const SECTION_TYPES = ['text', 'tip', 'phase', 'html', 'image'];

/**
 * Rebuilds a lesson's notes from the editor: the body section first, then the
 * sub-topics in the given order. Existing sections keep their id and image.
 */
function notesFromSections(existing: Row[], bodyHtml: string, sections: Row[]): Row[] {
  const byId = new Map(existing.map((n) => [Number(n.id), n]));
  const bi = bodyNoteIndex(existing);
  const body = bi >= 0 ? existing[bi] : null;
  const out: Row[] = [
    {
      ...(body ? { id: body.id } : {}),
      title: 'Lesson Content',
      sectionType: 'html',
      content: bodyHtml || '<p></p>',
      image: body?.image?.id ?? null,
      imageUrl: body?.imageUrl ?? null,
      order: 0,
    },
  ];
  sections.forEach((sec, i) => {
    const prev = sec?.id != null ? byId.get(Number(sec.id)) : undefined;
    if (prev && body && prev.id === body.id) return;
    out.push({
      ...(prev ? { id: prev.id } : {}),
      title: String(sec?.title || '').trim().slice(0, 255) || `Sub-topic ${i + 1}`,
      sectionType: SECTION_TYPES.includes(sec?.sectionType) ? sec.sectionType : 'html',
      content: String(sec?.content ?? '').trim() || '<p></p>',
      image: prev?.image?.id ?? null,
      imageUrl: sec?.imageUrl !== undefined ? sec.imageUrl || null : prev?.imageUrl ?? null,
      order: i + 1,
    });
  });
  return out;
}

/** Keeps the "Lesson Content" html note section in step with bodyHtml (the student app reads notes). */
function notesWithBody(existing: Row[], bodyHtml: string): Row[] {
  const notes = existing.map((n) => ({
    id: n.id,
    title: n.title,
    sectionType: n.sectionType,
    content: n.content,
    image: n.image?.id ?? null,
    order: n.order,
    imageUrl: n.imageUrl,
  }));
  const bi = bodyNoteIndex(notes);
  const html = bi >= 0 ? notes[bi] : undefined;
  if (html) html.content = bodyHtml;
  else if (bodyHtml) notes.push({ title: 'Lesson Content', sectionType: 'html', content: bodyHtml, order: 1 } as any);
  return notes;
}

async function approverEmails(strapi: Core.Strapi): Promise<string[]> {
  const users = (await strapi.db.query('admin::user').findMany({
    where: { isActive: true },
    populate: ['roles'],
  })) as AdminUserRow[];
  const profiles = await getProfiles(strapi, users.map((u) => u.id));
  return users
    .filter((u) => {
      const role = roleOf(u);
      const perms = permissionsFor(role, profiles.get(u.id));
      return role === 'Content Approver' || (role === 'Super Administrator' && perms.includes('approve_contents'));
    })
    .map((u) => u.email);
}

async function notify(strapi: Core.Strapi, s: CmsSession, lesson: Row, kind: 'submitted' | 'published' | 'revision') {
  try {
    if (kind === 'submitted') {
      for (const to of await approverEmails(strapi)) {
        await sendLoggedEmail(strapi, {
          to,
          recipientRole: 'Content Approver',
          subject: `[Review Requested] "${lesson.title}"`,
          eventType: 'Content Submitted for Review',
          html: workflowEmail({
            heading: 'A lesson is waiting for your review',
            message: `${s.name} submitted this lesson for review.`,
            title: lesson.title,
            lessonId: lesson.id,
          }),
          metadata: { contentId: String(lesson.id), title: lesson.title, submittedBy: s.name },
        });
      }
      return;
    }
    const to = lesson.authorEmail;
    if (!to) return;
    if (kind === 'published') {
      await sendLoggedEmail(strapi, {
        to,
        recipientRole: 'Content Creator',
        subject: `[Content Approved & Published] "${lesson.title}" is now live on LearnSteer 2.0`,
        eventType: 'Content Published',
        html: workflowEmail({
          heading: 'Your lesson is live',
          message: `${s.name} approved and published your lesson.`,
          title: lesson.title,
          lessonId: lesson.id,
        }),
        metadata: { contentId: String(lesson.id), title: lesson.title, approvedBy: s.name },
      });
    } else {
      await sendLoggedEmail(strapi, {
        to,
        recipientRole: 'Content Creator',
        subject: `[Revisions Requested] Feedback on "${lesson.title}"`,
        eventType: 'Content Revision Requested',
        html: workflowEmail({
          heading: 'Changes requested',
          message: `${s.name} reviewed your lesson and asked for changes.`,
          title: lesson.title,
          notes: lesson.reviewNotes,
          lessonId: lesson.id,
        }),
        metadata: { contentId: String(lesson.id), title: lesson.title, notes: lesson.reviewNotes, reviewer: s.name },
      });
    }
  } catch (err) {
    strapi.log.error(`[cms] notification failed: ${err instanceof Error ? err.message : err}`);
  }
}

async function isPublished(strapi: Core.Strapi, uid: string, documentId: string) {
  const row = await strapi.db.query(uid as any).findOne({
    where: { documentId, publishedAt: { $notNull: true } },
    select: ['id'],
  });
  return !!row;
}

export async function createLesson(strapi: Core.Strapi, s: CmsSession, input: Row) {
  if (!canDirectlyEdit(s)) forbid();
  const unit = (await strapi.db.query(UNIT).findOne({ where: { id: Number(input.unitId) } })) as Row | null;
  if (!unit) throw new errors.ValidationError('Unit not found.');

  const last = (await strapi.db.query(LESSON).findOne({
    where: { unit: { id: unit.id }, publishedAt: null },
    orderBy: { lessonNumber: 'desc' },
    select: ['lessonNumber'],
  })) as Row | null;
  const lessonNumber = (last?.lessonNumber || 0) + 1;

  const approver = canApproveContent(s);
  let target = targetFor(input.status || 'Draft');
  if (!approver && (target.publish || target.reviewStatus === 'approved' || target.reviewStatus === 'changes_requested')) {
    target = { reviewStatus: 'draft' };
  }

  const bodyHtml = input.bodyHtml || '';
  const doc = await strapi.documents(LESSON).create({
    data: {
      ...lessonData({ ...input, instructor: input.instructor || input.authorName || s.name }),
      unit: unit.documentId,
      lessonNumber,
      order: lessonNumber,
      videoUrl: input.videoUrl || '',
      durationMin: Number(input.targetMinutes ?? input.durationMin) || 45,
      lessonType: input.type || 'Video',
      targetDifficulty: ['Beginner', 'Intermediate', 'Advanced'].includes(input.targetDifficulty)
        ? input.targetDifficulty
        : 'Intermediate',
      authorName: s.name,
      authorEmail: input.authorEmail || s.email,
      reviewStatus: target.reviewStatus || 'draft',
      notes: Array.isArray(input.noteSections)
        ? notesFromSections([], bodyHtml || input.summary || '', input.noteSections)
        : bodyHtml || input.summary
          ? [{ title: 'Lesson Content', sectionType: 'html', content: bodyHtml || input.summary, order: 0 }]
          : [],
    } as any,
  });
  if (target.publish && approver) {
    await strapi.documents(LESSON).publish({ documentId: doc.documentId });
  }
  const created = { id: doc.id, documentId: doc.documentId, title: doc.title, authorEmail: doc.authorEmail };
  if (target.reviewStatus === 'in_review') await notify(strapi, s, created, 'submitted');
  await invalidateCurriculumCache();
  return { ...created, lessonNumber, status: lessonStatus(target.reviewStatus, !!target.publish) };
}

const canChangeCreator = (s: CmsSession) =>
  s.role === 'Super Administrator' || s.role === 'Administrator' || s.role === 'Developer';

export async function updateLesson(strapi: Core.Strapi, s: CmsSession, id: number | string, updates: Row) {
  if (!canDirectlyEdit(s) && !canApproveContent(s)) forbid();
  const approver = canApproveContent(s);
  const draft = await draftRow(strapi, LESSON, id, { notes: { populate: ['image'] } });
  const wasPublished = await isPublished(strapi, LESSON, draft.documentId);

  let u = { ...updates };
  // Content Creators can edit but not publish or write review notes; that goes
  // through the approval flow. Strip those fields rather than rejecting, because
  // the editor re-sends the lesson's current status with every save.
  if (!approver) {
    u = { ...u, isVisible: undefined, reviewNotes: undefined };
    if (['Published', 'Approved', 'Needs Revision'].includes(u.status)) u.status = undefined;
  } else if (!canDirectlyEdit(s)) {
    // Content Approvers review; they don't rewrite lessons (old CMS rule).
    u = { status: u.status, reviewNotes: u.reviewNotes, isVisible: u.isVisible, isLocked: u.isLocked };
  }

  const data = lessonData(u);
  if (canChangeCreator(s)) {
    const rawAuthor = u.authorName !== undefined ? u.authorName : u.author;
    if (rawAuthor !== undefined) {
      const cleaned = String(rawAuthor || '').trim().slice(0, 255);
      if (cleaned) data.authorName = cleaned;
    }
    if (u.authorEmail !== undefined) {
      data.authorEmail = String(u.authorEmail || '').trim().slice(0, 255);
    }
  }
  let target = targetFor(u.status);
  if (u.isVisible === true && approver && target.publish === undefined) target = { reviewStatus: 'approved', publish: true };
  if (u.isVisible === false && approver && target.publish === undefined) target = { ...target, publish: false };

  // Ignore "status unchanged" saves: the editor re-sends the current status.
  const current = lessonStatus(draft.reviewStatus, wasPublished);
  if (u.status && u.status === current) target = {};

  let newNotes: Row[] | undefined;
  if (Array.isArray(u.noteSections)) {
    newNotes = notesFromSections(draft.notes || [], u.bodyHtml ?? draft.bodyHtml ?? '', u.noteSections);
  } else if (u.bodyHtml !== undefined) {
    newNotes = notesWithBody(draft.notes || [], u.bodyHtml || '');
  }
  const noteKey = (n: Row) => [n.title, n.sectionType, n.content, n.imageUrl ?? null];
  const notesChanged =
    Array.isArray(u.noteSections) &&
    JSON.stringify((newNotes || []).map(noteKey)) !==
      JSON.stringify([...(draft.notes || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map(noteKey));

  const contentChanged =
    notesChanged || CONTENT_FIELDS.some((f) => data[f] !== undefined && JSON.stringify(data[f]) !== JSON.stringify(draft[f]));
  if (!approver && contentChanged && draft.reviewStatus === 'approved' && !target.reviewStatus) {
    // Editing an approved/live lesson sends it back for review; the live copy stays until re-approved.
    target = { reviewStatus: 'in_review' };
  }

  if (target.reviewStatus) data.reviewStatus = target.reviewStatus;
  if (target.reviewStatus === 'approved' || target.reviewStatus === 'changes_requested') {
    data.reviewer = s.name;
    data.reviewerEmail = s.email;
  }
  if (newNotes) data.notes = newNotes;

  if (Object.keys(data).length > 0) {
    await strapi.documents(LESSON).update({ documentId: draft.documentId, data: data as any });
  }

  const finalReview = data.reviewStatus ?? draft.reviewStatus;
  let published = wasPublished;
  if (target.publish === true) {
    await strapi.documents(LESSON).publish({ documentId: draft.documentId });
    published = true;
  } else if (target.publish === false && wasPublished) {
    await strapi.documents(LESSON).unpublish({ documentId: draft.documentId });
    published = false;
  } else if (approver && wasPublished && contentChanged && finalReview === 'approved') {
    // Approver edits to a live lesson go live straight away, like the old CMS.
    await strapi.documents(LESSON).publish({ documentId: draft.documentId });
  }

  const lesson = { id: draft.id, title: data.title ?? draft.title, authorEmail: draft.authorEmail, reviewNotes: data.reviewNotes ?? draft.reviewNotes };
  if (data.reviewStatus === 'in_review' && draft.reviewStatus !== 'in_review') await notify(strapi, s, lesson, 'submitted');
  if (target.publish === true && !wasPublished) await notify(strapi, s, lesson, 'published');
  if (data.reviewStatus === 'changes_requested' && draft.reviewStatus !== 'changes_requested') {
    await notify(strapi, s, lesson, 'revision');
  }
  await invalidateCurriculumCache();
  return { id: draft.id, status: lessonStatus(finalReview, published) };
}

export async function approveLesson(strapi: Core.Strapi, s: CmsSession, id: number | string) {
  if (!canApproveContent(s)) forbid();
  return updateLesson(strapi, s, id, { status: 'Published' });
}

export async function publishLesson(strapi: Core.Strapi, s: CmsSession, id: number | string) {
  if (!canApproveContent(s)) forbid();
  return updateLesson(strapi, s, id, { status: 'Published' });
}

export async function requestRevision(strapi: Core.Strapi, s: CmsSession, id: number | string, notes: string) {
  if (!canApproveContent(s)) forbid();
  return updateLesson(strapi, s, id, { status: 'Needs Revision', reviewNotes: notes || '' });
}

export async function createQuiz(strapi: Core.Strapi, s: CmsSession, input: Row) {
  if (!canDirectlyEdit(s)) forbid();
  const unit = input.unitId
    ? ((await strapi.db.query(UNIT).findOne({ where: { id: Number(input.unitId) }, populate: { subject: true } })) as Row | null)
    : null;
  const subject = unit?.subject
    ? unit.subject
    : input.subjectId
      ? ((await strapi.db.query(SUBJECT).findOne({ where: { id: Number(input.subjectId) } })) as Row | null)
      : null;
  const doc = await strapi.documents(QUIZ).create({
    data: {
      title: input.title,
      description: input.summary || '',
      medium: subject?.medium || 'Sinhala',
      streams: [subject?.stream || 'Bio Science'],
      subject: subject?.documentId,
      unit: unit?.documentId,
      isMock: input.type === 'Mid-Term Exam' || input.type === 'Final Exam',
      durationMin: Number(input.durationMinutes) || 45,
      targetDifficulty: ['Beginner', 'Intermediate', 'Advanced'].includes(input.targetDifficulty)
        ? input.targetDifficulty
        : 'Intermediate',
      wiwarana: String(input.wiwarana || ''),
      wiwaranaUrl: input.wiwaranaUrl ? String(input.wiwaranaUrl).slice(0, 500) : null,
      authorName: s.name,
      authorEmail: s.email,
    } as any,
  });
  if (input.status === 'Published' && canApproveContent(s)) {
    await strapi.documents(QUIZ).publish({ documentId: doc.documentId });
  }
  await invalidateCurriculumCache();
  return { id: doc.id, documentId: doc.documentId, title: doc.title };
}

const QUESTION_TYPES = ['mcq', 'essay', 'short_answer'];

/**
 * Saves a quiz from the dashboard quiz builder: details plus the full list of
 * questions (replaced as a whole, in the given order). `publish: true` makes it
 * live (approvers only); `publish: false` takes it offline.
 */
export async function updateQuiz(strapi: Core.Strapi, s: CmsSession, id: number | string, input: Row) {
  if (!canDirectlyEdit(s) && !canApproveContent(s)) forbid();
  const draft = await draftRow(strapi, QUIZ, id);
  const data: Row = {};

  if (canDirectlyEdit(s)) {
    if (input.title !== undefined) {
      const title = String(input.title || '').trim();
      if (!title) throw new errors.ValidationError('Quiz title is required.');
      data.title = title.slice(0, 255);
    }
    if (input.description !== undefined) data.description = String(input.description || '');
    if (input.wiwarana !== undefined) data.wiwarana = String(input.wiwarana || '');
    if (input.wiwaranaUrl !== undefined) data.wiwaranaUrl = input.wiwaranaUrl ? String(input.wiwaranaUrl).slice(0, 500) : null;
    if (input.durationMin !== undefined) data.durationMin = Math.max(0, Number(input.durationMin) || 0);
    if (input.targetDifficulty !== undefined && ['Beginner', 'Intermediate', 'Advanced'].includes(input.targetDifficulty)) {
      data.targetDifficulty = input.targetDifficulty;
    }
    if (input.isMock !== undefined) data.isMock = !!input.isMock;
    if (canChangeCreator(s)) {
      if (input.authorName !== undefined) {
        const cleaned = String(input.authorName || '').trim().slice(0, 255);
        if (cleaned) data.authorName = cleaned;
      }
      if (input.authorEmail !== undefined) {
        data.authorEmail = String(input.authorEmail || '').trim().slice(0, 255);
      }
    }
    if (input.unitId !== undefined) {
      const unit = input.unitId
        ? ((await strapi.db.query(UNIT).findOne({ where: { id: Number(input.unitId) }, populate: { subject: true } })) as Row | null)
        : null;
      data.unit = unit?.documentId ?? null;
      if (unit?.subject) data.subject = unit.subject.documentId;
    }
    if (Array.isArray(input.questions)) {
      data.questions = input.questions.map((q: Row, i: number) => {
        const type = QUESTION_TYPES.includes(q?.type) ? q.type : 'mcq';
        const text = String(q?.text || '').trim();
        if (!text) throw new errors.ValidationError(`Question ${i + 1} has no text.`);
        const options =
          type === 'mcq'
            ? (Array.isArray(q.options) ? q.options : [])
                .filter((o: Row) => String(o?.text || '').trim() || o?.imageUrl)
                .map((o: Row, j: number) => ({
                  label: String.fromCharCode(65 + j),
                  text: String(o.text || '').trim(),
                  imageUrl: o.imageUrl || null,
                  isCorrect: !!o.isCorrect,
                }))
            : [];
        if (type === 'mcq') {
          if (options.length < 2) throw new errors.ValidationError(`Question ${i + 1} needs at least 2 answer options.`);
          if (!options.some((o: Row) => o.isCorrect)) {
            throw new errors.ValidationError(`Question ${i + 1} needs a correct answer.`);
          }
        }
        return {
          type,
          text,
          explanation: String(q?.explanation || ''),
          imageUrl: q?.imageUrl || null,
          wiwaranaImageUrl: q?.wiwaranaImageUrl || null,
          unitName: q?.unitName ? String(q.unitName).slice(0, 150) : null,
          points: Math.max(0, Number(q?.points ?? 1) || 0),
          order: i,
          options,
        };
      });
    }
  }

  if (Object.keys(data).length > 0) {
    await strapi.documents(QUIZ).update({ documentId: draft.documentId, data: data as any });
  }

  let published = await isPublished(strapi, QUIZ, draft.documentId);
  if (input.publish === true) {
    if (!canApproveContent(s)) forbid('Only Content Approvers can publish quizzes.');
    await strapi.documents(QUIZ).publish({ documentId: draft.documentId });
    published = true;
  } else if (input.publish === false && published) {
    if (!canChangeCreator(s)) forbid('Unpublishing a quiz requires approval from a Super Admin, Administrator, or Developer.');
    await strapi.documents(QUIZ).update({
      documentId: draft.documentId,
      data: { unpublishRequested: false, unpublishRequestedBy: null, unpublishReason: null } as any,
    });
    await strapi.documents(QUIZ).unpublish({ documentId: draft.documentId });
    published = false;
  } else if (published && data.questions && canApproveContent(s)) {
    // Approver edits to a live quiz go live straight away, like lessons.
    await strapi.documents(QUIZ).publish({ documentId: draft.documentId });
  }
  await invalidateCurriculumCache();
  return { id: draft.id, isVisible: published };
}

export async function requestUnpublish(
  strapi: Core.Strapi,
  s: CmsSession,
  kind: 'lesson' | 'quiz',
  id: number | string,
  reason?: string
) {
  const uid = kind === 'lesson' ? LESSON : QUIZ;
  const draft = await draftRow(strapi, uid, id);
  const published = await isPublished(strapi, uid, draft.documentId);
  if (!published) throw new errors.ValidationError(`This ${kind} is not currently published.`);
  await strapi.documents(uid).update({
    documentId: draft.documentId,
    data: {
      unpublishRequested: true,
      unpublishRequestedBy: s.name,
      unpublishReason: String(reason || '').trim().slice(0, 500) || null,
    } as any,
  });
  await invalidateCurriculumCache();
  return { id: draft.id, unpublishRequested: true, unpublishRequestedBy: s.name };
}

export async function resolveUnpublish(
  strapi: Core.Strapi,
  s: CmsSession,
  kind: 'lesson' | 'quiz',
  id: number | string,
  approve: boolean
) {
  if (!canChangeCreator(s)) {
    forbid('Only Super Administrators, Administrators, or Developers can approve unpublish requests.');
  }
  const uid = kind === 'lesson' ? LESSON : QUIZ;
  const draft = await draftRow(strapi, uid, id);
  await strapi.documents(uid).update({
    documentId: draft.documentId,
    data: {
      unpublishRequested: false,
      unpublishRequestedBy: null,
      unpublishReason: null,
      ...(kind === 'lesson' && approve ? { reviewStatus: 'draft' } : {}),
    } as any,
  });
  let published = await isPublished(strapi, uid, draft.documentId);
  if (approve && published) {
    await strapi.documents(uid).unpublish({ documentId: draft.documentId });
    published = false;
  }
  await invalidateCurriculumCache();
  return { id: draft.id, isVisible: published, unpublishRequested: false };
}

export async function setEntityHidden(
  strapi: Core.Strapi,
  s: CmsSession,
  kind: 'lesson' | 'quiz',
  id: number | string,
  hidden: boolean
) {
  if (!canChangeCreator(s)) {
    forbid('Only Super Administrators, Administrators, or Developers can hide or unhide content.');
  }
  const uid = kind === 'lesson' ? LESSON : QUIZ;
  const draft = await draftRow(strapi, uid, id);
  const published = await isPublished(strapi, uid, draft.documentId);
  if (hidden && published) {
    throw new errors.ValidationError(
      `Only unpublished ${kind === 'lesson' ? 'lessons' : 'quizzes'} can be hidden. Please unpublish it first.`
    );
  }
  await strapi.documents(uid).update({
    documentId: draft.documentId,
    data: { isHidden: hidden } as any,
  });
  await invalidateCurriculumCache();
  return { id: draft.id, isHidden: hidden };
}

export async function deleteEntity(strapi: Core.Strapi, s: CmsSession, type: string, id: number | string) {
  if (type === 'lesson') {
    if (!canChangeCreator(s)) {
      forbid('Only Super Administrators (or Administrators/Developers for unpublished lessons) can delete lessons.');
    }
  } else if (type === 'exam' || type === 'quiz') {
    if (!canChangeCreator(s)) {
      forbid('Only Super Administrators, Administrators, or Developers can delete quizzes.');
    }
  }
  if (!canDirectlyEdit(s)) forbid();
  const n = Number(id);
  if (!Number.isInteger(n)) return; // optimistic client-only item

  const softDeleteDoc = async (uid: typeof LESSON | typeof QUIZ, documentId: string) => {
    if (await isPublished(strapi, uid, documentId)) {
      await strapi.documents(uid).unpublish({ documentId });
    }
    await strapi.documents(uid).update({
      documentId,
      data: { isDeleted: true } as any,
    });
  };

  const removeLessonsOfUnit = async (unitId: number) => {
    const rows = (await strapi.db.query(LESSON).findMany({ where: { unit: { id: unitId } }, select: ['documentId'] })) as Row[];
    for (const docId of new Set(rows.map((r) => r.documentId))) await softDeleteDoc(LESSON, docId);
    const qs = (await strapi.db.query(QUIZ).findMany({ where: { unit: { id: unitId } }, select: ['documentId'] })) as Row[];
    for (const docId of new Set(qs.map((r) => r.documentId))) await softDeleteDoc(QUIZ, docId);
  };

  if (type === 'subject' || type === 'course') {
    const subject = (await strapi.db.query(SUBJECT).findOne({ where: { id: n } })) as Row | null;
    if (!subject) return;
    const units = (await strapi.db.query(UNIT).findMany({ where: { subject: { id: n } } })) as Row[];
    for (const u of units) {
      await removeLessonsOfUnit(u.id);
      await strapi.documents(UNIT).delete({ documentId: u.documentId });
    }
    await strapi.documents(SUBJECT).delete({ documentId: subject.documentId });
  } else if (type === 'unit') {
    const unit = (await strapi.db.query(UNIT).findOne({ where: { id: n } })) as Row | null;
    if (!unit) return;
    await removeLessonsOfUnit(unit.id);
    await strapi.documents(UNIT).delete({ documentId: unit.documentId });
  } else if (type === 'lesson') {
    const draft = await draftRow(strapi, LESSON, n);
    if ((s.role === 'Administrator' || s.role === 'Developer') && (await isPublished(strapi, LESSON, draft.documentId))) {
      forbid('Administrators and Developers can only delete unpublished lessons. Please unpublish it first.');
    }
    await softDeleteDoc(LESSON, draft.documentId);
  } else if (type === 'exam' || type === 'quiz') {
    const draft = await draftRow(strapi, QUIZ, n);
    await softDeleteDoc(QUIZ, draft.documentId);
  }
  await invalidateCurriculumCache();
}

export { displayName };
