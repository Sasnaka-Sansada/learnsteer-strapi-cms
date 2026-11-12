# LearnSteer Strapi CMS

Content management for **LearnSteer 2.0**, rebuilt on **Strapi 5** (TypeScript, PostgreSQL on Neon, Docker), following the LearnSteer CMS Dashboard plan: Strapi owns content, roles and the editorial workflow; Go services stay responsible for the student platform and heavy processing.

It replaces the earlier Next.js + Drizzle CMS (`Sasnaka-Sansada/learnsteer-cms`). Staff use the **LearnSteer Dashboard** in [`dashboard/`](dashboard/README.md): the old CMS's UI, unchanged for users, now running on Strapi. The Strapi admin panel at `/admin` is still there for administrators.

## Where it fits

```
STAFF SIDE (this repo)                                   STUDENT SIDE (existing)
┌──────────────────────────────┐                         ┌─────────────────────────────────┐
│ dashboard/ (Next.js, old UI) │                         │ learnsteer-frontend (React)     │
│        │ /api/cms            │   student sync          │              │                  │
│ Strapi 5 + /admin            │ ──────────────────────► │ learnsteer-backend (Go)         │
│ Neon: learnsteer-strapi      │  (writes published      │ Neon: ss-learnsteer / neondb    │
│ R2: uploads, SMTP: email     │   content to its tables)│                                 │
└──────────────────────────────┘                         └─────────────────────────────────┘
```

The CMS has its **own database**. When the student sync is on, published content is written into the student platform's existing tables, so the Go backend works unchanged (see [Student platform sync](#student-platform-sync)).

## Features

- **Old CMS UI** (`dashboard/`): dashboard, curriculum explorer, BlockNote lesson editor, approval queue, users, email log, account settings, on Strapi's API.
- **Content model** mirroring the existing LearnSteer data: Subject, Unit, Lesson, Quiz, Past Paper, Revision Module.
- **Editorial workflow** (no Strapi Enterprise needed): Authors write and submit, Editors approve and publish, with email notifications at each step.
- **Staff accounts**: invite with a temporary password by email, change role, deactivate, delete, reset password.
- **Email** through SMTP (nodemailer), every email recorded in the Email Log.
- **Uploads** to Cloudflare R2 (S3-compatible); PDF-only fields with a size limit.
- **Student platform sync** of published content into the existing LearnSteer tables.
- **All existing content migrated** from the current database and checked against it.
- **REST API** for other services, protected by API tokens.
- **Docker image** tested in production mode.

## Content model

| Content type | Draft & Publish | Fields (main) |
|---|---|---|
| Subject | no | name, code (unique), stream, medium, icon, color, order |
| Unit | no | subject, unitNumber, name, description, color, order |
| Lesson | yes | unit, lessonNumber, title, instructor, videoUrl, durationMin, lessonType, body (rich text), note sections, resources, reviewStatus, reviewNotes |
| Quiz | yes | title, medium, streams, isMock, session, duration, release/end dates, questions -> options |
| Past Paper | yes | subject, year, title, isModel, duration, structure, paper + marking scheme |
| Revision Module | yes | subject, unit, title, topicsCount, short notes + essay guide |

- Tables are prefixed `ls_` so they can never clash with the student platform's tables (`lessons`, `subjects`, ...).
- `legacyId` on every type stores the id from the old database, so imports are re-runnable and content can be mapped back.
- Files from the old system are kept as links (`externalUrl`, `paperUrl`, `imageUrl`, ...) to `cdn.learnsteer.lk` until upload storage is decided.
- Student data (users, submissions, answers, progress, Q&A) is intentionally **not** in the CMS.

## Roles and workflow

| Old CMS role | Strapi admin role | Can |
|---|---|---|
| Super Administrator | Super Admin | everything |
| Content Approver | Editor | approve, request changes, publish |
| Content Creator | Author | create and edit own drafts, submit for review |

Rules enforced in `src/review-workflow.ts` (on top of role permissions):

1. Only Editors / Super Admins can publish lessons.
2. Only Editors / Super Admins can set Review status to `approved` or `changes_requested`.
3. A lesson can only be published once its Review status is `approved`.

Flow: Author saves a draft -> sets Review status to `in_review` -> Editor either requests changes (with Review notes) or approves and publishes.

## PDF uploads

`src/pdf-only.ts` rejects any non-PDF (by MIME type) and anything over `PDF_MAX_MB` (default 50) attached to lesson resources, quiz marking schemes, past papers and revision modules. Uploaded PDFs are stored as-is; there is no PDF processing yet.

## Migrated content

Imported with `scripts/import-legacy.js` (read-only on the source, re-runnable) and verified against the source database:

| | Imported |
|---|---|
| Subjects / Units | 15 / 30 |
| Lessons | 62, with 70 note sections and 60 resources |
| Quizzes | 6 live quizzes, 299 questions, 1,495 options (one correct answer each) |
| Past papers | 56 |
| Revision modules | 42 |

Quizzes deleted in the old CMS (6, including test quizzes) were not imported.

## Getting started

Requirements: Node 20-24, and either Docker (local Postgres) or a Neon database.

```bash
git clone https://github.com/methuliH/learnsteer-strapi-cms.git
cd learnsteer-strapi-cms
npm install
cp .env.example .env    # replace every "tobemodified" secret, set the database
npm run develop         # http://localhost:1337/admin
```

Local Postgres (optional):

```bash
docker run -d --name learnsteer-strapi-pg -e POSTGRES_USER=strapi -e POSTGRES_PASSWORD=strapi \
  -e POSTGRES_DB=learnsteer_strapi -p 127.0.0.1:5434:5432 postgres:17
```

On first start, open `/admin` and register the first administrator (becomes Super Admin), then invite the team under **Settings -> Administration panel -> Users** as Author or Editor.

### Neon

Use the **pooled** connection string with SSL, on a database dedicated to Strapi (never the student platform's tables):

```
DATABASE_URL=postgresql://USER:PASSWORD@ep-xxxx-pooler.REGION.aws.neon.tech/strapi?sslmode=require
DATABASE_SSL=true
```

## Scripts

| Command | What it does |
|---|---|
| `npm run develop` | Dev server with auto-reload and admin panel |
| `npm run build` / `npm run start` | Production build / start |
| `npm run verify:rules` | Boots Strapi without HTTP, checks the PDF and workflow rules as an Author and an Editor (expects `11/11 passed`), cleans up after itself |
| `npm run import:legacy` | Imports content from the old database. Needs `SOURCE_DATABASE_URL`; supports `--dry-run` |

## API

Content is available over Strapi's REST API at `/api/...` (for example `/api/lessons?populate[notes]=true&populate[resources]=true`). Public access is off; create an API token under **Settings -> API Tokens** (read-only for consumers such as the Go backend).

The LearnSteer Dashboard uses its own endpoints under `/api/cms/*` (login, curriculum, approval, users, email log, uploads). They authenticate with the dashboard session (issued by `/api/cms/auth/login` to Strapi admin users) and run the same role and review-workflow rules as `/admin`.

## Dashboard

See [`dashboard/README.md`](dashboard/README.md). Locally: start Strapi, then `cd dashboard && npm install && npm run dev` (http://localhost:3000), and sign in with a Strapi admin account.

| Old CMS role | Strapi role | Dashboard can |
|---|---|---|
| Super Administrator | Super Admin | everything; managing users needs the `accounts_management` permission, creating admins `admin_account_creation` |
| Content Approver | Editor | approve, request changes, publish |
| Content Creator | Author | create and edit lessons, submit for review |

## Email

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (Gmail: an app password on port 465). Sent: welcome emails with a temporary password (invite / resend), password-reset links, "review requested" to Editors, "published" and "changes requested" to the author. Every attempt is stored in the **Email Log** (shown in the dashboard), including failures. Without `SMTP_HOST` nothing is sent and entries are logged as Failed.

## Uploads (Cloudflare R2)

Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` and `R2_PUBLIC_URL` (the bucket's public r2.dev URL or a custom domain). Without `R2_BUCKET`, files go to `public/uploads` on the server's disk, which most hosts wipe on redeploy, so use R2 in production.

## Student platform sync

`src/sync/student-sync.ts` writes **published** content into the student platform's tables (`subjects`, `units`, `lessons`, `lesson_notes`, `lesson_resources`, `quizzes`, `questions`, `options`, `past_papers`, `revision_modules`). Turn it on with `STUDENT_SYNC_ENABLED=true` and `STUDENT_DB_URL` (test against a Neon branch of `ss-learnsteer` first).

- `legacyId` is the row id in the student DB. New content gets a row on first publish and its id is stored back.
- Publish / update creates or updates the row; edits to a live lesson reach students when it is (re)published.
- Unpublish or delete **hides** lessons and quizzes (`is_visible = false`); they are never deleted, so progress, Q&A and submissions survive. Subjects and units are never deleted there either. Past papers and revision modules are removed when unpublished.
- Quiz questions are replaced only while a quiz has no submissions.
- Only columns that exist in the target table are written.
- Sync runs after the save and never blocks editors; failures are logged. A Super Admin can backfill everything with `POST /api/cms/sync/student-platform`.

## Deployment

```bash
docker build -t learnsteer-strapi-cms .
docker run -p 1337:1337 --env-file .env.production learnsteer-strapi-cms
```

Secrets are runtime environment variables only; `.env*` files are excluded from the image. Strapi needs a long-running server (Render, Railway, Fly.io, a VPS, Strapi Cloud), not a serverless platform such as Vercel. The dashboard can go on Vercel (`STRAPI_URL` = the Strapi URL); set `PUBLIC_URL`, `CMS_DASHBOARD_URL` and `CMS_SESSION_SECRET` on Strapi.

## Project structure

```
src/
  api/                 content types (schema.json) + controllers/routes/services
  api/cms/             /api/cms/* endpoints used by the dashboard
  cms/                 dashboard backend: sessions, users/roles, curriculum, email
  sync/student-sync.ts writes published content to the student platform DB
  components/          lesson note sections & resources, quiz questions & options
  pdf-only.ts          PDF type/size validation
  review-workflow.ts   Author -> Editor rules
  index.ts             registers the rules and the sync
dashboard/             LearnSteer Dashboard (Next.js, the old CMS UI)
scripts/
  import-legacy.js     migration from the old database
  verify-rules.js      rule checks
config/                Strapi config (database, server, admin, plugins: email, upload)
Dockerfile             two-stage production image (Strapi only)
```

## Before going live

1. **Hosting** for Strapi (e.g. Render, Singapore region) and the dashboard (e.g. Vercel).
2. **Real keys**: SMTP and R2 settings, a long random `CMS_SESSION_SECRET`.
3. **Student sync**: point `STUDENT_DB_URL` at a Neon branch of `ss-learnsteer`, run the backfill, check the Go app, then switch to production.
4. **Delete the test accounts** (`test-author@local.test`, `test-editor@local.test`, `test-admin@local.test`).
5. Optional: move files from `cdn.learnsteer.lk` into R2, and decide on PDF processing (thumbnails, compression, watermarking).

## Change history

See [`BUILD_LOG.md`](BUILD_LOG.md) for every change, with what was checked at each step.
