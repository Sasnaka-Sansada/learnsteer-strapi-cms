import type { Core } from '@strapi/strapi';
import { Pool, PoolClient } from 'pg';
import { resolveBackendDb } from '../db-target';

/**
 * Student-platform bridge: writes PUBLISHED content from Strapi into the
 * existing LearnSteer tables (subjects, units, lessons, lesson_notes,
 * lesson_resources, quizzes, questions, options, past_papers,
 * revision_modules), so the Go backend keeps working unchanged.
 *
 * Off unless STUDENT_SYNC_ENABLED=true and STUDENT_DB_URL are set.
 *
 * Safety rules (student data hangs off these tables with ON DELETE CASCADE):
 *  - `legacyId` on each Strapi entry is the row id in the student DB. New
 *    entries get a row on first publish and their legacyId is stored back.
 *  - Lessons and quizzes are never deleted there: unpublish/delete only sets
 *    is_visible = false, so progress, Q&A and submissions are kept.
 *  - Subjects and units are never deleted there (that would cascade).
 *  - Quiz questions/options are only replaced while the quiz has no
 *    submissions; afterwards only the quiz row itself is updated.
 *  - Only columns that exist in the target table are written (checked once
 *    via information_schema), so a slightly older schema still works.
 */

type Row = Record<string, any>;

const SUBJECT = 'api::subject.subject';
const UNIT = 'api::unit.unit';
const LESSON = 'api::lesson.lesson';
const QUIZ = 'api::quiz.quiz';
const PAST_PAPER = 'api::past-paper.past-paper';
const REVISION = 'api::revision-module.revision-module';
const SYNCED = new Set([SUBJECT, UNIT, LESSON, QUIZ, PAST_PAPER, REVISION]);

let pool: Pool | null = null;
const columnCache = new Map<string, Set<string>>();

export const syncEnabled = () =>
  process.env.STUDENT_SYNC_ENABLED === 'true' && !!resolveBackendDb().connectionString;

/** The student-DB connection pool (exported for scripts/tests). */
export function getPool(): Pool {
  if (!pool) {
    const cfg = resolveBackendDb();
    const ssl = cfg.ssl ? { rejectUnauthorized: cfg.rejectUnauthorized } : false;
    pool = new Pool({ connectionString: cfg.connectionString, ssl, max: 3, idleTimeoutMillis: 30_000 });
  }
  return pool;
}

async function columns(c: PoolClient, table: string): Promise<Set<string>> {
  if (!columnCache.has(table)) {
    const r = await c.query(
      `select column_name from information_schema.columns where table_schema = current_schema() and table_name = $1`,
      [table]
    );
    columnCache.set(table, new Set(r.rows.map((x) => x.column_name)));
  }
  return columnCache.get(table)!;
}

async function tableExists(c: PoolClient, table: string) {
  return (await columns(c, table)).size > 0;
}

/** Keep only keys that are real columns; undefined values are dropped. */
async function filter(c: PoolClient, table: string, row: Row): Promise<Row> {
  const cols = await columns(c, table);
  if (cols.size === 0) throw new Error(`Table "${table}" not found in the student database.`);
  return Object.fromEntries(Object.entries(row).filter(([k, v]) => cols.has(k) && v !== undefined));
}

/** Insert (no id) or upsert by id. Returns the row id. */
async function upsert(c: PoolClient, table: string, id: number | null | undefined, row: Row): Promise<number> {
  const data = await filter(c, table, row);
  const keys = Object.keys(data);
  const vals = keys.map((k) => data[k]);
  const q = (k: string) => `"${k}"`;
  if (id) {
    const exists = await c.query(`select 1 from ${q(table)} where id = $1`, [id]);
    if (exists.rowCount) {
      if (keys.length) {
        await c.query(`update ${q(table)} set ${keys.map((k, i) => `${q(k)} = $${i + 2}`).join(', ')} where id = $1`, [id, ...vals]);
      }
      return id;
    }
    const all = ['id', ...keys];
    await c.query(
      `insert into ${q(table)} (${all.map(q).join(', ')}) values (${all.map((_, i) => `$${i + 1}`).join(', ')})`,
      [id, ...vals]
    );
    // Keep the bigserial ahead of explicit ids.
    await c.query(`select setval(pg_get_serial_sequence($1, 'id'), greatest((select max(id) from ${q(table)}), 1))`, [table]).catch(() => undefined);
    return id;
  }
  const r = await c.query(
    `insert into ${q(table)} (${keys.map(q).join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
    vals
  );
  return Number(r.rows[0].id);
}

function fileUrl(media: Row | null | undefined, fallback?: string | null): string | null {
  const url = media?.url;
  if (url) {
    if (/^https?:\/\//.test(url)) return url;
    const base = (process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 1337}`).replace(/\/$/, '');
    return `${base}${url}`;
  }
  return fallback || null;
}

async function setLegacyId(strapi: Core.Strapi, uid: string, documentId: string, legacyId: number) {
  // Query engine on purpose: no document middlewares, so no sync loop.
  await strapi.db.query(uid as any).updateMany({ where: { documentId }, data: { legacyId } });
}

async function published(strapi: Core.Strapi, uid: string, documentId: string, populate: any = {}): Promise<Row | null> {
  return (await strapi.db.query(uid as any).findOne({
    where: { documentId, publishedAt: { $notNull: true } },
    populate,
  })) as Row | null;
}

async function anyVersion(strapi: Core.Strapi, uid: string, documentId: string): Promise<Row | null> {
  return (await strapi.db.query(uid as any).findOne({ where: { documentId }, select: ['id', 'legacyId', 'documentId'] })) as Row | null;
}

// ----------------------------------------------------------------- per type

async function syncSubject(strapi: Core.Strapi, c: PoolClient, documentId: string): Promise<number | null> {
  const s = await published(strapi, SUBJECT, documentId);
  if (!s) return null;
  const id = await upsert(c, 'subjects', s.legacyId, {
    name: s.name,
    code: s.code,
    stream: s.stream,
    medium: s.medium,
    icon: s.icon,
    color: s.color,
    order_index: s.order ?? 0,
  });
  if (id !== s.legacyId) await setLegacyId(strapi, SUBJECT, documentId, id);
  return id;
}

async function subjectId(strapi: Core.Strapi, c: PoolClient, subject: Row | null | undefined): Promise<number | null> {
  if (!subject) return null;
  return subject.legacyId || (await syncSubject(strapi, c, subject.documentId));
}

async function syncUnit(strapi: Core.Strapi, c: PoolClient, documentId: string): Promise<number | null> {
  const u = await published(strapi, UNIT, documentId, { subject: true });
  if (!u) return null;
  const sid = await subjectId(strapi, c, u.subject);
  if (!sid) throw new Error(`Unit "${u.name}" has no subject; not synced.`);
  const id = await upsert(c, 'units', u.legacyId, {
    subject_id: sid,
    unit_number: u.unitNumber,
    name: u.name,
    description: u.description,
    color: u.color,
    order_index: u.order ?? 0,
  });
  if (id !== u.legacyId) await setLegacyId(strapi, UNIT, documentId, id);
  return id;
}

async function unitId(strapi: Core.Strapi, c: PoolClient, unit: Row | null | undefined): Promise<number | null> {
  if (!unit) return null;
  return unit.legacyId || (await syncUnit(strapi, c, unit.documentId));
}

async function hideRow(c: PoolClient, table: string, id: number | null | undefined) {
  if (!id) return;
  const cols = await columns(c, table);
  const sets: string[] = [];
  if (cols.has('is_visible')) sets.push('is_visible = false');
  if (cols.has('is_deleted')) sets.push('is_deleted = true');
  if (sets.length > 0) {
    await c.query(`update "${table}" set ${sets.join(', ')} where id = $1`, [id]);
  }
}

async function syncLesson(strapi: Core.Strapi, c: PoolClient, documentId: string) {
  const l = await published(strapi, LESSON, documentId, {
    unit: true,
    notes: { populate: ['image'] },
    resources: { populate: ['file'] },
  });
  if (!l) {
    // Unpublished or deleted: hide, never delete (keeps student progress and Q&A).
    const v = await anyVersion(strapi, LESSON, documentId);
    await hideRow(c, 'lessons', v?.legacyId);
    return;
  }
  const uid = await unitId(strapi, c, l.unit);
  if (!uid) throw new Error(`Lesson "${l.title}" has no unit; not synced.`);
  const id = await upsert(c, 'lessons', l.legacyId, {
    unit_id: uid,
    lesson_number: l.lessonNumber,
    title: l.title,
    instructor: l.instructor,
    video_url: l.videoUrl || '',
    duration_min: l.durationMin ?? 0,
    lesson_type: l.lessonType,
    is_visible: true,
    is_locked: !!l.isLocked,
    order_index: l.order ?? 0,
    summary: l.summary,
    body_html: l.bodyHtml,
    target_difficulty: l.targetDifficulty,
    reviewer: l.reviewer,
    reviewer_email: l.reviewerEmail,
    review_notes: l.reviewNotes,
    tags: Array.isArray(l.tags) ? l.tags.map(String) : null,
    author_email: l.authorEmail,
    status: 'Published',
  });
  if (id !== l.legacyId) await setLegacyId(strapi, LESSON, documentId, id);

  // Notes and resources have no student data attached; replace them.
  await c.query('delete from lesson_notes where lesson_id = $1', [id]);
  for (const n of [...(l.notes || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    await upsert(c, 'lesson_notes', null, {
      lesson_id: id,
      section_type: n.sectionType || 'text',
      title: n.title,
      content_markdown: n.content || '',
      image_url: fileUrl(n.image, n.imageUrl),
      order_index: n.order ?? 0,
    });
  }
  await c.query('delete from lesson_resources where lesson_id = $1', [id]);
  for (const r of l.resources || []) {
    const url = fileUrl(r.file, r.externalUrl);
    if (!url) continue;
    await upsert(c, 'lesson_resources', null, {
      lesson_id: id,
      title: r.title,
      file_url: url,
      file_type: r.fileType || (r.file?.ext ? String(r.file.ext).replace('.', '').toUpperCase() : 'PDF'),
      file_size: r.fileSize || (r.file?.size ? `${Math.round(r.file.size)} KB` : null),
      color: r.color,
    });
  }
}

async function syncQuiz(strapi: Core.Strapi, c: PoolClient, documentId: string) {
  const qz = await published(strapi, QUIZ, documentId, {
    subject: true,
    unit: true,
    markingScheme: true,
    wiwaranaPdf: true,
    questions: { populate: { image: true, wiwaranaImage: true, options: { populate: ['image'] } } },
  });
  if (!qz) {
    const v = await anyVersion(strapi, QUIZ, documentId);
    await hideRow(c, 'quizzes', v?.legacyId);
    return;
  }
  const id = await upsert(c, 'quizzes', qz.legacyId, {
    title: qz.title,
    description: qz.description,
    medium: qz.medium,
    stream: Array.isArray(qz.streams) && qz.streams.length ? qz.streams.map(String) : ['General'],
    subject_id: await subjectId(strapi, c, qz.subject),
    unit_id: await unitId(strapi, c, qz.unit),
    is_mock: !!qz.isMock,
    session_number: qz.sessionNumber ?? 1,
    duration_min: qz.durationMin ?? 0,
    target_difficulty: qz.targetDifficulty || 'Intermediate',
    release_date: qz.releaseDate,
    end_date: qz.endDate,
    marking_scheme_url: fileUrl(qz.markingScheme, qz.markingSchemeUrl) || fileUrl(qz.wiwaranaPdf, qz.wiwaranaUrl),
    wiwarana: qz.wiwarana || null,
    wiwarana_url: fileUrl(qz.wiwaranaPdf, qz.wiwaranaUrl),
    is_visible: true,
    is_deleted: false,
    updated_at: new Date(),
  });
  if (id !== qz.legacyId) await setLegacyId(strapi, QUIZ, documentId, id);

  if (await tableExists(c, 'submissions')) {
    const subs = await c.query('select 1 from submissions where quiz_id = $1 limit 1', [id]);
    if (subs.rowCount) {
      strapi.log.warn(`[student-sync] quiz ${id} "${qz.title}" has submissions; questions not replaced (quiz details updated).`);
      return;
    }
  }
  await c.query('delete from questions where quiz_id = $1', [id]); // options cascade
  for (const q of [...(qz.questions || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    const qid = await upsert(c, 'questions', null, {
      quiz_id: id,
      type: q.type || 'mcq',
      text_markdown: q.text || '',
      image_url: fileUrl(q.image, q.imageUrl),
      explanation: q.explanation,
      wiwarana_image_url: fileUrl(q.wiwaranaImage, q.wiwaranaImageUrl),
      unit_name: q.unitName,
      points: q.points ?? 1,
      order_index: q.order ?? 0,
    });
    for (const o of q.options || []) {
      await upsert(c, 'options', null, {
        question_id: qid,
        text: o.text || '',
        image_url: fileUrl(o.image, o.imageUrl),
        is_correct: !!o.isCorrect,
      });
    }
  }
}

async function syncPastPaper(strapi: Core.Strapi, c: PoolClient, documentId: string) {
  const p = await published(strapi, PAST_PAPER, documentId, { subject: true, paper: true, markingScheme: true });
  if (!p) {
    const v = await anyVersion(strapi, PAST_PAPER, documentId);
    if (v?.legacyId) await c.query('delete from past_papers where id = $1', [v.legacyId]);
    return;
  }
  const sid = await subjectId(strapi, c, p.subject);
  if (!sid) throw new Error(`Past paper "${p.title}" has no subject; not synced.`);
  const id = await upsert(c, 'past_papers', p.legacyId, {
    subject_id: sid,
    year: p.year,
    badge: p.badge,
    is_model: !!p.isModel,
    title: p.title,
    duration_min: p.durationMin,
    structure: p.structure,
    paper_pdf_url: fileUrl(p.paper, p.paperUrl),
    marking_scheme_url: fileUrl(p.markingScheme, p.markingSchemeUrl),
  });
  if (id !== p.legacyId) await setLegacyId(strapi, PAST_PAPER, documentId, id);
}

async function syncRevision(strapi: Core.Strapi, c: PoolClient, documentId: string) {
  const m = await published(strapi, REVISION, documentId, { subject: true, unit: true, shortNotes: true, essayGuide: true });
  if (!m) {
    const v = await anyVersion(strapi, REVISION, documentId);
    if (v?.legacyId) await c.query('delete from revision_modules where id = $1', [v.legacyId]);
    return;
  }
  const sid = await subjectId(strapi, c, m.subject);
  if (!sid) throw new Error(`Revision module "${m.title}" has no subject; not synced.`);
  const id = await upsert(c, 'revision_modules', m.legacyId, {
    subject_id: sid,
    unit_id: await unitId(strapi, c, m.unit),
    title: m.title,
    topics_count: m.topicsCount ?? 0,
    short_notes_pdf_url: fileUrl(m.shortNotes, m.shortNotesUrl),
    essay_guide_pdf_url: fileUrl(m.essayGuide, m.essayGuideUrl),
    is_popular: !!m.isPopular,
  });
  if (id !== m.legacyId) await setLegacyId(strapi, REVISION, documentId, id);
}

const HANDLERS: Record<string, (s: Core.Strapi, c: PoolClient, d: string) => Promise<unknown>> = {
  [SUBJECT]: syncSubject,
  [UNIT]: syncUnit,
  [LESSON]: syncLesson,
  [QUIZ]: syncQuiz,
  [PAST_PAPER]: syncPastPaper,
  [REVISION]: syncRevision,
};

/** Sync one document in its own transaction. Throws on failure. */
export async function syncDocument(strapi: Core.Strapi, uid: string, documentId: string) {
  const c = await getPool().connect();
  try {
    await c.query('begin');
    await HANDLERS[uid](strapi, c, documentId);
    await c.query('commit');
  } catch (err) {
    await c.query('rollback').catch(() => undefined);
    throw err;
  } finally {
    c.release();
  }
}

/** Full backfill of everything published (Super Admin "sync all"). */
export async function syncAll(strapi: Core.Strapi) {
  if (!syncEnabled()) throw new Error('Student sync is off. Set STUDENT_SYNC_ENABLED=true and STUDENT_DB_URL.');
  const result: Record<string, { synced: number; failed: number; errors: string[] }> = {};
  for (const uid of [SUBJECT, UNIT, LESSON, QUIZ, PAST_PAPER, REVISION]) {
    const rows = (await strapi.db.query(uid as any).findMany({
      where: { publishedAt: { $notNull: true } },
      select: ['documentId'],
    })) as Row[];
    const r = (result[uid] = { synced: 0, failed: 0, errors: [] as string[] });
    for (const docId of new Set(rows.map((x) => x.documentId))) {
      try {
        await syncDocument(strapi, uid, docId);
        r.synced++;
      } catch (err) {
        r.failed++;
        if (r.errors.length < 10) r.errors.push(`${docId}: ${err instanceof Error ? err.message : err}`);
      }
    }
  }
  return result;
}

/**
 * Hooks the sync into the Document Service. Runs after the write succeeded and
 * outside the request, so a student-DB problem never blocks an editor; failures
 * are logged.
 */
export function registerStudentSync(strapi: Core.Strapi) {
  strapi.documents.use(async (context, next) => {
    const result = await next();
    if (!SYNCED.has(context.uid) || !syncEnabled()) return result;
    const action = context.action;
    const draftAndPublish = ![SUBJECT, UNIT].includes(context.uid);
    const relevant = draftAndPublish
      ? ['publish', 'unpublish', 'delete', 'discardDraft'].includes(action)
      : ['create', 'update'].includes(action);
    if (!relevant) return result;

    const params = context.params as { documentId?: string };
    const documentId = params.documentId || (result as Row | undefined)?.documentId;
    if (!documentId) return result;

    // Deletes are handled by the second middleware, which reads the legacy id before the rows go.
    if (action === 'delete') return result;

    setImmediate(() => {
      syncDocument(strapi, context.uid, documentId).catch((err) =>
        strapi.log.error(`[student-sync] ${context.uid} ${documentId} (${action}) failed: ${err instanceof Error ? err.message : err}`)
      );
    });
    return result;
  });

  // Deletes: read the legacy id BEFORE the rows disappear, then hide/delete in the student DB.
  strapi.documents.use(async (context, next) => {
    if (context.action !== 'delete' || !SYNCED.has(context.uid) || !syncEnabled()) return next();
    const documentId = (context.params as { documentId?: string }).documentId;
    const before = documentId ? await anyVersion(strapi, context.uid, documentId) : null;
    const result = await next();
    const legacyId = before?.legacyId;
    if (!legacyId) return result;
    setImmediate(async () => {
      const c = await getPool().connect();
      try {
        if (context.uid === LESSON) await hideRow(c, 'lessons', legacyId);
        else if (context.uid === QUIZ) await hideRow(c, 'quizzes', legacyId);
        else if (context.uid === PAST_PAPER) await c.query('delete from past_papers where id = $1', [legacyId]);
        else if (context.uid === REVISION) await c.query('delete from revision_modules where id = $1', [legacyId]);
        else strapi.log.warn(`[student-sync] ${context.uid} ${legacyId} deleted in the CMS; left in the student DB on purpose (deleting would cascade to student data).`);
      } catch (err) {
        strapi.log.error(`[student-sync] delete ${context.uid} ${legacyId} failed: ${err instanceof Error ? err.message : err}`);
      } finally {
        c.release();
      }
    });
    return result;
  });
}

export async function closeStudentSync() {
  await pool?.end().catch(() => undefined);
  pool = null;
}
