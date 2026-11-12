# LearnSteer Dashboard

The staff UI of the old LearnSteer CMS (Next.js, shadcn/ui), now running on the Strapi CMS in the parent folder. Same screens as before: dashboard, curriculum explorer (columns, tree map, cards), lesson editor (BlockNote), approval queue, users, email log and account settings.

It has **no database of its own**. Every read and write goes to Strapi's `/api/cms/*` with the signed-in user's session, so Strapi enforces the roles, the review workflow, upload rules and the student-platform sync.

| Old CMS | Now |
|---|---|
| Drizzle on the shared student DB | Strapi (`/api/cms`), its own Neon DB |
| `cms_users` table | Strapi admin users (Super Admin / Editor / Author) + Staff Profile (avatar, department, permissions) |
| UploadThing | Strapi media library (Cloudflare R2 in production) via `/api/upload` |
| nodemailer in the app | Strapi email plugin (SMTP), every email logged |
| Email log in browser memory | Email Log content type in Strapi |

## Run it

Strapi must be running first (`npm run develop` in the parent folder, port 1337).

```bash
npm install
cp .env.example .env.local   # STRAPI_URL=http://localhost:1337
npm run dev                  # http://localhost:3000
```

Sign in with a Strapi admin account. New staff are invited from the Users page; they get an email with a temporary password.

## Deploy

Any Next.js host (Vercel works: the dashboard holds no state). Set `STRAPI_URL` to the public Strapi URL, and on the Strapi side set `CMS_DASHBOARD_URL` (links in emails) to the dashboard's URL.

## Where things are

- `src/lib/strapi.ts`: server-side client for `/api/cms`
- `src/lib/auth.ts`, `src/proxy.ts`: session cookie (token issued by Strapi), login redirect
- `src/actions/*`: server actions, same names and return shapes as the old CMS, now calling Strapi
- `src/lib/uploads.tsx`, `src/app/api/upload/route.ts`: image uploads to Strapi
