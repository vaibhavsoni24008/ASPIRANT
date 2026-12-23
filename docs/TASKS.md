# Aspirant — Milestone Plan & Tasks

> **Workflow rule:** Build **one milestone at a time**. After every milestone:
> 1. Run lint, type check, tests (`vitest`), and `npm run build`.
> 2. Open the app in the browser and verify it visually and functionally.
> 3. Write a simple beginner-friendly test guide for the user.
> 4. Make a small git commit (never commit secrets; ask before pushing).
> 5. **Stop and wait** for the user's "go" before starting the next milestone.

---

## Milestone 0 — Project Setup, Folder Structure, Docs, Mock Mode
- [x] Read current official docs (Next.js 16, YouTube Data API v3, IFrame Player API, Gemini API / `@google/genai`, Supabase SSR, Vercel Fluid Compute)
- [x] Write `docs/PRD.md`, `docs/HLD.md`, `docs/LLD.md`, `docs/TASKS.md`
- [x] Wait for user's "go" (Milestone 0 only)
- [x] Initialize git repo (with clean `.gitignore`, no secrets)
- [x] Scaffold Next.js 16 + TypeScript strict + Tailwind CSS + Zod v4 + Vitest v5
- [x] Create `.env.example`, `src/lib/env.ts`, `MOCK_MODE=true` seed data & local SVG thumbnails
- [x] Build Landing page, Privacy & Terms pages (linking YouTube ToS & Google Privacy Policy), and basic layout shell
- [x] Verify: lint, typecheck, tests, build, browser preview, git commit

## Milestone 1 — Auth, Onboarding, Database with Security Rules
- [x] Write `supabase/migrations/0001_initial_schema.sql` (all 13 tables, indexes, triggers, RLS on every table)
- [x] Create Supabase helpers (`client.ts`, `server.ts`, `admin.ts`) and Next.js 16 `src/proxy.ts` (`getClaims()`)
- [x] Build Sign Up / Log In pages (email + password only in V1; Google login later) + Mock Auth toggle for `MOCK_MODE=true`
- [x] Build Onboarding flow (name, exam, 18+ confirmation, note language, add 1–5 channels step wired to mock/real API)
- [x] Build Settings page with Account & Data Deletion (`DELETE /api/account`)
- [x] Add rate-limit utility and `requireUser()` / `requireAdultForAi()` helpers + tests
- [x] Verify: lint, typecheck, tests, build, browser preview, git commit

## Milestone 2 — Channels & Library with Refresh
- [ ] Build server-only YouTube Data API v3 client (`channels.list`, `playlistItems.list`, `videos.list`, `playlists.list` — zero `search.list`)
- [ ] Build URL/`@handle` validator, ISO-8601 duration parser, incremental refresh (<1h skip, stop at first known ID), 30-day staleness handler, quota fallback
- [ ] Implement `/api/channels/*` and `/api/videos` (local DB search/filter only)
- [ ] Build YouTube-inspired (original Aspirant branding) Library UI: top bar, left sidebar (`All`, channels, `Playlists`, `Continue watching`, `Watch later`), responsive video grid, confirm card, manual Refresh, "Load older", Shorts ≤3 min heuristic toggle
- [ ] Add unit tests for parsing, refresh stop rule, and 30-day filtering
- [ ] Verify: lint, typecheck, tests, build, browser preview, git commit

## Milestone 3 — Watch Page & Progress
- [ ] Integrate official YouTube IFrame Player API (`rel=0`, ≥200×200px, zero overlays, controls/branding untouched)
- [ ] Implement throttled playback progress saving (`PUT /api/videos/[id]/progress`) & Watch Later toggle
- [ ] Show "Continue where you left off" card in Library / Home
- [ ] Build Study Room layout (1280px+ desktop grid: lecture top-left, panel right, clock bottom-left, controls bottom-right)
- [ ] Build "I have a doubt here" timestamp capture & Thought Parking box
- [ ] Handle `YT.PlayerState.ENDED` by keeping the YouTube player visible and showing the Quiz panel beside it
- [ ] Verify: lint, typecheck, tests, build, browser preview, git commit

## Milestone 4 — Timer, Clock, Focus Mode, Session Summary
- [ ] Build "Start Session" modal/flow (25 / 50 / 90 min + goal)
- [ ] Build live clock with seconds, countdown timer, and gentle alarm
- [ ] Build Focus Mode (Fullscreen request, debounced `visibilitychange` + `blur` exit detector, warning toast, `beforeunload` prompt, Exit with confirmation, honest non-locking notice)
- [ ] Build Session Summary (focus minutes, tab exits, lectures, mistakes, plant growth delta)
- [ ] Build simple Study Calendar view of completed sessions
- [ ] Verify: lint, typecheck, tests, build, browser preview, git commit

## Milestone 5 — AI Lecture Pack with Jobs & Caching
- [ ] **Pre-check:** Confirm against current official Gemini API docs which model has a free tier (no billing enabled) and supports YouTube URLs; update `GEMINI_MODEL` in `.env.example` and docs
- [ ] Implement `AiProvider` interface, Zod v4 `LecturePackSchema`, `prompts.ts` (grounding + Hinglish + prompt-injection rules), and `chunking.ts` (15-min clips + merge)
- [ ] Implement `GeminiProvider` (`@google/genai`, `GEMINI_MODEL`, `MEDIA_RESOLUTION_LOW`, `startOffset`/`endOffset`, single retry on invalid output)
- [ ] Implement `MockProvider` (realistic JEE/NEET/GATE pack + staged progress)
- [ ] Implement `ai_jobs` runner + `/api/ai/lecture-pack` + `/api/ai/jobs/[id]` + `/api/ai/jobs/[id]/tick` (`maxDuration = 300`) with shared cache, daily quota limit, 18+ gate, and `AI_ENABLED` flag
- [ ] Build Notes UI ("Make notes" button, progress bar, structured sections, formulas, one-page sheet, important Q&A, clickable timestamps, AI disclaimer, "Report a mistake")
- [ ] Add unit tests for schema, timestamp validation, chunking, retry, and MockProvider
- [ ] Verify: lint, typecheck, tests, build, browser preview, git commit

## Milestone 6 — Quiz, Timestamp Jump, Mistake Notebook, Doubt Chat, PDF
- [ ] Build deterministic quiz grader (JEE MCQ+numerical, NEET MCQ, GATE MCQ+MSQ+numerical) + tests
- [ ] Build Quiz UI ("AI practice" badge, submit, explanations, **"Watch this part again"** seeking player to `startSeconds`)
- [ ] Build Mistake Notebook page with spaced repetition (`+1, +3, +7` days) & tests
- [ ] Build Doubt Chat powered by stored lecture pack (cites timestamps, admits gaps)
- [ ] Add clean `@media print` stylesheet for one-page & full notes PDF export
- [ ] Verify: lint, typecheck, tests, build, browser preview, git commit

## Milestone 7 — Cozy Desk Design, Moods, Music, Zen Mode
- [ ] Craft Cozy Desk CSS theme: arched window with Warm Night, Midnight Rain, and Soft Morning moods
- [ ] Add soft lamp glow, notebook-styled notes panel, glowing digital clock, melting candle synced to timer, growing plant synced to focus minutes, and original motivational sticky notes
- [ ] Implement Zen Mode (on by default when a session starts, fades secondary UI)
- [ ] Add licensed royalty-free local ambient audio (off by default, auto-pauses when lecture plays) with license credits
- [ ] Add font/theme preferences, keyboard shortcuts, and `prefers-reduced-motion` polish
- [ ] Verify: lint, typecheck, tests, build, browser preview, git commit

## Milestone 8 — Tests, Accessibility, Security Check, README, Deployment
- [ ] Complete unit & RLS isolation tests (User A cannot read/modify User B's rows)
- [ ] Run accessibility audit (keyboard nav, ARIA labels, contrast, reduced motion, responsive check)
- [ ] Security audit (no exposed secrets, auth checks on every route/action, rate limits, 18+ gate, `MOCK_MODE=false` guardrails)
- [ ] Write beginner-friendly `README.md` (free-tier-only / no-billing setup: local mock mode, Supabase Free with email auth, YouTube Data API free quota, Gemini free tier, Vercel Hobby deploy)
- [ ] Final lint, typecheck, tests, build, browser walkthrough of full V1 flow, git commit
- [ ] Ask before pushing or deploying to production
