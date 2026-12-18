# Handoff: set this copy up as a new client's tracker

You are Claude Code, working in a **duplicate** of the Hydrone Project Tracker folder. The owner wants a separate tracker for a **different client**, with the client's **own Supabase database**, **own GitHub repo** and **own Vercel project**. Nothing may be shared with the original Hydrone project.

Do the steps in order. Ask the owner for anything marked ASK. Never print, log or commit secrets.

## 0. Rules

- Never push to `Tejas-1017/Hydrone_tracker` or `aayushsatam/Hydrone_tracker`. They belong to the original project.
- Never copy values from the old `server/.env`. Use `server/.env.example` and new values.
- Confirm before anything outward-facing: creating a repo, pushing, deploying, changing the database.
- Do not run `npm run seed:online` on the client's database. It adds fake demo accounts.

## 1. Detach from the old project

Check the folder first (`git remote -v`, `git log --oneline -3`).

- If `.git` was copied, delete it and run `git init -b main`. This drops the old history and remotes.
- Delete copied build output and secrets: `node_modules`, `client/.next`, `server/.env`, `.vercel`, `server/local-data`, and `reports/*.pdf` (they are Hydrone's work reports).
- Make the first commit only after step 4 (rebrand), so the client's repo has no Hydrone history.

## 2. Local setup

ASK for: the client's Supabase **Session pooler** connection string (Supabase -> Connect -> Session pooler; special characters in the password must be percent-encoded).

1. `copy server\.env.example server\.env`, then set:
   - `DATABASE_URL` = the new string
   - `JWT_SECRET` = new random value, 32+ characters (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
   - `CRON_SECRET` = another new random value
   - `CLIENT_ORIGIN=http://localhost:5173`
   - `LLM_OFFLINE=1`
   - leave SMTP, WhatsApp and Zoom empty unless the client provides them
2. `npm install`
3. `npm run db:migrate -w server` (creates all tables, migrations 0000 to 0004)
4. Run `npm run dev:server` (API on port 4000) and `npm run dev:client` (site on http://localhost:5173; `/api` is proxied to the server). Check that the sign-in page loads.
5. `npm test` should pass (116 tests, they use an in-memory database, not the client's).

## 3. First boss account

Use `npm run create:boss -w server` (set `DATABASE_URL`, `BOSS_NAME`, `BOSS_EMAIL`, `BOSS_PASSWORD` of 12+ characters in the terminal first, never in a file). Or run this in the Supabase SQL Editor:

```sql
create extension if not exists pgcrypto;
insert into users (name, email, password_hash, global_role, can_assign_work, can_create_projects)
values ('Boss Name', lower('boss@client.com'), crypt('Password12345', gen_salt('bf', 12)), 'admin', true, true)
on conflict (email) do update
  set global_role = 'admin', can_assign_work = true, can_create_projects = true;
```

The boss signs in at the **Admin** tab. Ask them to change the password afterwards. Sign-up stays closed (`ALLOW_SIGNUP` off); the boss adds employees inside the app.

## 4. Rebrand

ASK for: company name, logo file, brand colours.

- Search the whole project for `Hydrone` (case-insensitive) and replace it with the client's name: page titles, sidebar, sign-in page, emails, WhatsApp texts, PDFs (`server/src/services/pdf.js`), `README.md`, docs.
- Logo: replace the files in `client/public` and the logo component; check the favicon.
- Colours: the theme variables are in `client/app/globals.css` (navy plus royal blue). Keep the existing structure and change values only.
- Remove Hydrone-specific demo data and docs that mention the old client (`demoData.js` names, `DEMO.md`, `reports/`).
- Run the tests and check every main page in the browser after the rename.

## 5. Own GitHub repo

ASK for: the new repo URL (an empty repo under the owner's account).

Before committing run `git status` and confirm no `.env` is staged (`.gitignore` already excludes it). Then:

```
git add -A
git commit -m "Initial commit: <client> project tracker"
git remote add origin <new repo URL>
git push -u origin main
```

## 6. Deploy on Vercel (when the owner is ready)

`vercel.json` at the repo root already defines two services: `client` (Next.js, serves `/`) and `server` (Express, entry `server/src/vercel.js`, serves `/api`). The daily cron calls `/api/cron`.

In Vercel: import the new repo, keep Root Directory as the repo root, add environment variables for **Production**:

| Name            | Value                                                                    |
| --------------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`  | the client's Supabase Session pooler string                              |
| `JWT_SECRET`    | new random value, 32+ chars (not the one used by Hydrone)                |
| `CRON_SECRET`   | another new random value                                                 |
| `CLIENT_ORIGIN` | the exact site address, `https://...`, no trailing slash, no `www` mixup |
| `LLM_OFFLINE`   | `1`                                                                      |

Then redeploy. Known pitfalls:

- **"Cross-origin request refused" on sign-in** means `CLIENT_ORIGIN` is missing or does not exactly match the address in the browser bar. Fix it and redeploy (env changes only apply to new deployments).
- Changed a custom domain? Update `CLIENT_ORIGIN` to match.
- The `/api` prefix must reach Express unchanged; if API calls 404 after deploy, check this first.
- PDF download reads pdfkit font files at run time; if it fails on Vercel, the font files may need to be force-included in the server bundle.
- `DEPLOY.md` and `scripts/deploy-vercel.js` still describe the old single-project setup (Root Directory `client`). Update or ignore them.

## 7. Done when

- The app runs locally against the client's database with the client's branding.
- The boss can sign in; no Hydrone name, logo, data or secrets remain.
- The code is in the owner's own GitHub repo, and (if requested) live on its own Vercel project.
