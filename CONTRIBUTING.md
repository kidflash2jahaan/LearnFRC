# Contributing to LearnFRC

Thanks for helping! LearnFRC ([learnfrc.com](https://learnfrc.com)) is a free set of lessons on every job on a *FIRST* Robotics Competition team: mechanical, CAD, programming, electrical, controls, drive team, scouting, strategy, business, media and safety. It's built and run by a high-school student, it's free, and you don't need an account to read it. There's also an [iPhone, iPad and Mac app](https://apps.apple.com/us/app/learnfrc-robotics-lessons/id6838844954) built from the same content.

Come say hi on Discord: https://discord.gg/kvfDuptnh9

## Ways to help

**Fix a mistake in a lesson or article.** Don't open a pull request for this. Lesson and article text lives in LearnFRC's database, not in this repo, so a PR can't change it. Instead, open the lesson on learnfrc.com, scroll to the bottom and hit **Suggest an edit**. You'll need a free account. Your edit goes to review, shows up on the [contributions page](https://learnfrc.com/contributions), and you keep the credit when it lands. To propose a whole new lesson, open a guide (like Mechanical) and hit **Contribute a lesson** under its modules.

**Report a bug or pitch an idea.** Open an issue with the bug report or feature idea form. For a missing topic or a problem across many lessons, use the lesson content form.

**Write code.** Work on whatever you think would make LearnFRC better: bug fixes, new tools, accessibility, performance, tests, the app. Small fixes can go straight to a pull request. For anything big, open an issue or talk it through on Discord first so nobody wastes a weekend.

**Found a security or privacy problem?** Please don't post it publicly. Email 29pardhananij@sagehillschool.org instead. [SECURITY.md](SECURITY.md) has the details.

## How changes get in

1. Fork the repo and make a branch off `main`.
2. Make your change. Keep each pull request to one thing.
3. Run the checks below.
4. Open a pull request and fill in the template, with screenshots if anything looks different.
5. The maintainer reviews every pull request. Expect questions or small change requests, that's normal. Once it's approved and every review comment is resolved, the maintainer merges it. If you push new commits after an approval, the pull request needs a fresh review.

Merging to `main` deploys straight to learnfrc.com, which is why nothing goes in without a review.

You won't get access to the production database, its keys or the hosting account, and you don't need them. Everything below runs against a copy of the database on your own computer. If you need production data to fix something, describe what you need in the issue and the maintainer will look.

## Run the site on your computer

You need:

- **Node.js 24** (the tests need Node's built-in TypeScript support)
- **Docker** ([Docker Desktop](https://www.docker.com/products/docker-desktop/) or OrbStack on a Mac), for the local Supabase
- **Git**

Then:

```bash
git clone https://github.com/YOUR-USERNAME/LearnFRC.git
cd LearnFRC
npm ci

# Start a local Supabase (database, auth, email inbox) in Docker.
# The first run downloads a few GB of images, so give it a while.
npx supabase start

# Point the site at it. The example file already has the local values.
cp .env.local.example .env.local

# Copy the public lessons, articles and achievements into your local database.
npm run db:seed

npm run dev
```

Open http://localhost:3000. The guides, lessons and articles should all be there.

> **Heads up:** this setup is new (December 2026) and nobody has run it end to end on a real `npx supabase start` yet. The database migrations were replayed on a stand-in Postgres 17 and match production's schema, and the seed script was checked against that stand-in, but the Docker stack, local sign-up and email confirmation are untested. If a step breaks, open an issue with the error, or ask on Discord. Fixing this guide is a great first PR.

**What `npm run db:seed` does.** It reads departments, modules, lessons, articles and achievements from LearnFRC's live database with the public key the website and the app already ship, so it only sees what any signed-out visitor can see, and writes them into your local database. It never copies accounts, progress or anything else about a person, and it refuses to write anywhere except your own machine. Run it again anytime to pull the latest lessons.

**Signing up locally.** Go to http://localhost:3000/signup. Supabase sends the confirmation email to a local inbox at http://127.0.0.1:54324 instead of a real one, so open it there and click the link. Put that email in `ADMIN_EMAILS` in `.env.local` (then restart `npm run dev`) and it becomes a super admin, so `/admin` works.

**Other handy commands.**

| Command | What it does |
|---|---|
| `npx supabase status` | Shows the local URLs and keys |
| `npx supabase db reset` | Wipes the local database and re-runs every migration (then run `npm run db:seed` again) |
| `npx supabase stop` | Stops the Docker containers |

Supabase Studio, a web view of your local database, is at http://127.0.0.1:54323.

### Environment variables

`.env.local.example` lists every one. Only the first group is needed.

| Variable | Needed? | What happens without it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Yes | Nothing works. The example file has the fixed local values. |
| `NEXT_PUBLIC_SITE_URL` | Yes | Links in emails, including the sign-up confirmation, don't point at your computer. |
| `ADMIN_EMAILS` | Recommended | No admin pages for you. |
| `EMAIL_DEV_OUTBOX` | Recommended | The site's own emails (welcome, digests, letters) aren't saved anywhere. With it, each one is written as a JSON file into that folder. |
| `CRON_SECRET` | Only to call the cron routes by hand | Most cron routes refuse every request. |
| `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `MAILING_ADDRESS` | No | Real email is off. |
| `VERCEL_ANALYTICS_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID` | No | Traffic numbers on `/admin` and the daily snapshot are empty. |
| `NEXT_PUBLIC_APPLE_SIGNIN` and the `APPLE_*` keys | No | No Sign in with Apple. |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | No | Nothing you'd notice. Production only. |
| `LIFECYCLE_DRY_RUN` | No | Set it to `1` to make the reminder-email cron preview instead of send. |
| `CLASSES_*`, `CLOUDFLARE_*`, `R2_*`, `AI_GATEWAY_API_KEY` | No | Live classes stay hidden. `CLASSES_DEV_SWITCHES=1` shows them on a dev server, but the video rooms, recordings and reviews need keys that stay with the maintainer. |

Google sign-in also doesn't work locally, since it needs OAuth keys. Use email and password.

## Checks before you open a pull request

```bash
npm test            # unit tests (node --test)
npm run typecheck   # generates Next's route types, then runs tsc
npx eslint path/to/files/you/changed
```

`npm run lint` checks the whole repo. It currently reports a handful of older errors on `main` (11 errors and 8 warnings as of December 2026), so lint the files you touched and make sure you didn't add new ones. Cleaning up the old ones is a welcome PR too.

## Things worth knowing about this codebase

**What's where.**

- `src/app/`: the pages and API routes (Next.js App Router).
- `src/lib/app/`: the rules. Completing a lesson, XP and streaks, achievements, profile edits, sign-up, email consent, account deletion, leaderboards, public profiles. The website and the app both call these.
- `src/app/api/app/`: the routes the native app calls.
- `src/components/`: shared React components.
- `supabase/migrations/`: the database schema, one SQL file per change.
- `apple/`: the SwiftUI app for iPhone, iPad and Mac.
- `docs/DESIGN.md`: the design system.

**This is Next.js 16.** It's newer than most tutorials and newer than what most AI assistants were trained on, and some APIs and conventions changed. Before using a Next.js API, check the guide that ships in `node_modules/next/dist/docs/`, and pay attention to deprecation warnings. If you use an AI coding tool, point it at `AGENTS.md`.

**Rules live in `src/lib/app/`.** If you change how something works (what a lesson completion is worth, what makes a username valid), change it there, never in just one route or server action. That's how the website and the app stay the same.

**Don't break the app.** The app on people's phones reads the catalog tables (`departments`, `modules`, `lessons`, `articles`, `achievements`) straight from Supabase and calls the `/api/app/*` routes. If you change a catalog column, a route's request or response, or what `/api/app/reference` serves, only add fields, never rename or remove them, and keep `apple/docs/API.md` and section 7 of `apple/docs/ARCHITECTURE.md` true.

**Database changes.** Add a new file in `supabase/migrations/` (`npx supabase migration new what_it_does` makes one with the right timestamp). Add things rather than changing or dropping them, turn on row level security for every new table, and check that `npx supabase db reset` runs clean. The maintainer applies migrations to production after merging. A few older migrations are marked "Reconstructed from production": they were first applied by hand and were rebuilt from the live schema so a fresh database matches.

**Design: Pit Lane.** Every page follows `docs/DESIGN.md`. The short version: one accent color (green), equal edges on the 12-column grid, lots of air, 44px tap targets, and no sideways scroll at phone width. A visual change shouldn't change what anything does.

**Writing.** Copy on the site is plain and friendly, like one student explaining something to another. **No em dashes or en dashes** in anything people see. Use a comma, a colon or a full stop instead. Write *FIRST* in italics in the UI, the way *FIRST*'s trademark policy asks.

**Comments.** The codebase explains *why* in its comments, a lot. Match that: if a choice wouldn't be obvious to the next person, write it down.

**Never commit secrets.** No keys, tokens or passwords in code, commits or screenshots, and never commit `.env.local` (git already ignores it). The keys in `.env.local.example` are the public demo values that only work against a local Supabase.

## The app

The app in `apple/` is SwiftUI, generated into an Xcode project with XcodeGen (`xcodegen generate` in `apple/`). It reads the live catalog and calls learnfrc.com. A Debug build can send its `/api/app/*` calls to your local `npm run dev` instead with the launch argument `-LFAPIBase http://localhost:3000`. That only moves those calls: the app still reads the catalog from the live database (`AppConfig.supabaseURL`). Start with `apple/docs/ARCHITECTURE.md`.

## Licenses

Code is under the [MIT License](LICENSE). Lesson, article, glossary and quiz text is under [CC BY-NC-SA 4.0](CONTENT-LICENSE.md). The LearnFRC name, logo, app icon, trailer images and *FIRST* trademarks aren't covered by either. By opening a pull request, you agree your contribution is released under the same license as the part you changed.

## Be kind

A lot of people here are students, some on their first pull request ever. Be patient, assume good intent, and help each other out.
