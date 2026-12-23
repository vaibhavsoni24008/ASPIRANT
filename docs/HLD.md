# Aspirant — High-Level Design (HLD)

> **Plain-English summary:** This document shows the big picture of how Aspirant's pieces connect — what runs in the student's browser, what runs safely on the server, how data is stored in Supabase, how YouTube and Gemini are called, and how `MOCK_MODE` lets everything run locally without API keys.

---

## 1. Tech Stack (Verified Against Official Docs)

| Layer | Technology | Notes from Current Docs |
| --- | --- | --- |
| Framework | **Next.js 16** (App Router, latest patched `16.5.x`) | React 19.2, Turbopack default, async `params`/`searchParams`/`cookies()`, **`proxy.ts`** replaces `middleware.ts`, opt-in caching |
| Language | **TypeScript** (strict mode) | Shared types & Zod-inferred schemas |
| Styling | **Tailwind CSS** | Cozy desk theme tokens, `@media print` PDF sheet, `prefers-reduced-motion` |
| Database & Auth | **Supabase** (Postgres + Auth: Email only in V1; Google OAuth later) | `@supabase/ssr` (`^0.12.7`) + `@supabase/supabase-js` (`^2.121.0`). Free tier; RLS enabled on **every** table |
| Video Metadata | **YouTube Data API v3** | Server-only. Uses `channels.list`, `playlistItems.list`, `videos.list`, `playlists.list` (1 unit each; **never** `search.list`) |
| Video Playback | **YouTube IFrame Player API** | Browser embed with `rel=0`, ≥ 200×200px, no overlays |
| AI Engine | **Gemini API** via `@google/genai` | Server-only behind `AiProvider` interface. Free tier only (no billing); model name from `GEMINI_MODEL` env var (confirm free-tier + YouTube URL support before Milestone 5) |
| Validation | **Zod v4** (`zod@^4.0.0`) | Strict JSON validation for API inputs & AI outputs (supports `.toJSONSchema()`) |
| Testing | **Vitest** (`vitest@^5.1.2`) | Unit tests for schemas, quota/refresh logic, AI parsing, mistake scheduler, RLS checks |
| Hosting | **Vercel Hobby** (free tier, no billing) | Fluid Compute default `maxDuration = 300s` (5 min) hard cap |

---

## 2. System Architecture

```mermaid
flowchart TB
  subgraph Browser["Student Browser (Desktop 1280px+)"]
    UI["Next.js App Router UI (Client Components)"]
    YTPlayer["YouTube IFrame Player (rel=0, no overlays)"]
    Timer["Focus Mode, Clock, Candle, Plant, Local Audio"]
  end

  subgraph Server["Next.js 16 Server (Vercel Fluid Compute)"]
    Proxy["proxy.ts (JWT refresh via getClaims())"]
    RSC["Server Components & Server Actions"]
    API["Route Handlers (/api/*) + Rate Limiter"]
    YTClient["YouTube Data API Client (server-only)"]
    AI["AiProvider Interface"]
    Gemini["GeminiProvider (@google/genai)"]
    Mock["MockProvider + Mock Data Store"]
  end

  subgraph External["External Services"]
    SupaAuth["Supabase Auth (Email only in V1)"]
    SupaDB["Supabase Postgres (RLS on all tables)"]
    YTAPI["YouTube Data API v3"]
    GeminiAPI["Gemini API (Video Understanding Preview)"]
  end

  Browser --> Proxy --> RSC
  Browser --> API
  UI --> YTPlayer
  UI --> Timer
  RSC --> SupaDB
  API --> SupaAuth
  API --> SupaDB
  API --> YTClient --> YTAPI
  API --> AI
  AI --> Gemini --> GeminiAPI
  AI --> Mock
```

**Why this separation matters (beginner explanation):**
- **Secrets stay on the server:** API keys for YouTube, Gemini, and the Supabase admin/service key are only read inside Server Components, Server Actions, and Route Handlers. They never get bundled into browser JavaScript.
- **Only public values reach the browser:** `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (plus public feature flags if needed, derived server-side).
- **One place to swap AI:** All AI calls go through `AiProvider`, so switching from Gemini to another model/provider later (for cost or under-18 compliance) means writing one new adapter file, not rewriting the app.

---

## 3. Authentication & Security Boundary (Next.js 16 + Supabase)

1. **`proxy.ts` (replaces `middleware.ts` in Next.js 16):**
   - Creates a Supabase server client using `@supabase/ssr`.
   - Calls `supabase.auth.getClaims()` (never `getSession()`, which only reads unverified cookies) to validate and refresh auth cookies on every request.
   - Performs optimistic redirects (e.g., logged-out user hitting `/library` → `/login`).
2. **Real authorization on the server:**
   - Every Server Component, Server Action, and Route Handler independently calls `supabase.auth.getUser()` to verify the user ID.
   - **Defense in depth:** Even if an application check has a bug, **Postgres Row Level Security (RLS)** ensures User A can never read or write User B's rows.
3. **Privileged server client (Service Role):**
   - Used **only** for tightly scoped server tasks that must write shared YouTube cache rows (`channels`, `videos`) or shared AI cache rows (`lecture_packs`) and background `ai_jobs` updates. Always checks the calling user's session and permissions *before* executing.

---

## 4. YouTube Sync & 30-Day Caching Strategy

Quota budget (default Google Cloud project): **10,000 units/day** for standard endpoints.
- `channels.list` = **1 unit**
- `playlists.list` = **1 unit**
- `playlistItems.list` = **1 unit** (up to 50 videos/page)
- `videos.list` = **1 unit** (up to 50 video IDs/call)
- `search.list` = **100 units** (separate 100 calls/day cap) — **NEVER USED**

```mermaid
flowchart LR
  Open["Library opens or Refresh clicked"] --> Check{"Channel checked > 1 hr ago?"}
  Check -- No --> Cache["Serve shared Postgres cache"]
  Check -- Yes --> Fetch["playlistItems.list (page 1, 50 items)"]
  Fetch --> Known{"First video already in DB?"}
  Known -- Yes --> Stop["Stop early, update last_checked_at"]
  Known -- No --> Details["videos.list for new IDs (duration + embeddable)"]
  Details --> Filter["Hide private, deleted, non-embeddable"]
  Filter --> Upsert["Upsert videos with fetched_at = now()"]
  Upsert --> Cache
```

- **Shared cache:** If 50 students follow the same physics channel, we fetch it **once per hour**, not 50 times.
- **30-day compliance rule:** On read/refresh (and via an optional cleanup route/cron), any YouTube metadata row with `fetched_at < now() - interval '30 days'` is either re-fetched from YouTube API or purged so we comply with **YouTube Developer Policies Section III.E.4**.
- **Quota fallback:** If YouTube returns HTTP `403` (`quotaExceeded`), serve existing cached rows with a calm banner explaining new videos couldn't be fetched right now.

---

## 5. AI Lecture Pack Pipeline (Resumable Chunked Jobs)

### Why chunked jobs?
- A JEE/GATE one-shot lecture can be **1 to 3 hours long**.
- Sending an entire 3-hour lecture in one request risks:
  - Exceeding output token limits or reducing timestamp accuracy.
  - Timing out on **Vercel Hobby (300s hard cap)**.
- **Solution:** Split into **15-minute clipped segments** (`900s` each) using Gemini's `videoMetadata: { startOffset, endOffset }` and `MEDIA_RESOLUTION_LOW` (~100 tokens/sec ≈ ~90,000 input tokens per 15-min clip — easily inside the 1M-token context window!).

```mermaid
stateDiagram-v2
  [*] --> queued: Student clicks "Make notes"
  queued --> processing: Worker claims job
  processing --> processing: Process next 15-min clip\n(save chunk_results[i], update progress)
  processing --> merging: All clips done
  merging --> done: Merge + Zod validate\n(retry once if invalid)
  processing --> queued: Transient error (attempts < max)
  processing --> failed: Max retries or permanent error
  merging --> failed: Invalid output after retry
  done --> [*]
  failed --> [*]
```

### Free-Tier Requirement & Token Budget (No Billing Enabled)
- **Whole project runs on free tiers with no billing enabled** (Vercel Hobby, Supabase Free, YouTube Data API v3 default free quota, Gemini API free tier).
- At `MEDIA_RESOLUTION_LOW`: ~66–70 visual tokens/frame (1 FPS) + 32 audio tokens/sec ≈ **~100 tokens/sec** (~90,000 input tokens per 15-min clip; ~360,000 input tokens per 60-min lecture).
- **Model selection (verify before Milestone 5):** Set via `GEMINI_MODEL` env var (never hardcoded). Before implementing `GeminiProvider` in Milestone 5, confirm against current official Gemini API docs which model has a **free tier with no billing enabled** and supports **YouTube URL video understanding**.
- **Important YouTube URL limit:** Free tier caps Gemini YouTube URL processing at **8 hours of video/day** (preview status). Only **public** YouTube videos are supported.
- **Reference paid rates (for future scaling only, not used in V1):** `gemini-4-hydrogen` (\$1.50 / 1M input, \$7.50 / 1M output) or `gemini-3.5-flash-lite` (\$0.30 / 1M input, \$2.50 / 1M output). Shared caching across users keeps usage minimal.
- **How the job advances without a paid queue service:** For V1 (Vercel Hobby compatible), the client polls `POST /api/ai/jobs/[id]/tick` (or `GET` status + lightweight `POST` step) while the job modal/tab is open. Each HTTP call processes **at most one 15-minute clip** (or the merge step), saves progress to `ai_jobs` in Postgres, and returns within seconds to ~45s — safely under the 300s cap! Row-level locking / atomic status claim prevents duplicate work if two tabs poll at once. If a student closes the tab mid-job, reopening the video resumes from the last completed clip.

---

## 6. Doubt Chat, Grading & Mistake Notebook Flow

- **Doubt Chat:** Reads the cached `lecture_packs` JSON for that video + student question, calls `aiProvider.answerDoubt(...)` (cheap text-only call, **no** video re-upload), returns an answer with cited `startSeconds` timestamps or honestly states the lecture doesn't cover it.
- **Quiz Grading:**
  - Single-correct MCQ & MSQ: graded deterministically on the server (zero AI cost, instant).
  - Numerical answer: graded deterministically with configurable tolerance (e.g., exact or ±1% / rounding specified by question); optional `aiProvider.gradeAnswer(...)` fallback only when free-text step comparison is needed.
- **Spaced Repetition (Mistake Notebook):**
  - Wrong answer creates/resets a row in `mistakes` with `stage = 0`, `next_review_at = now() + 1 day`.
  - Correct review advances: `stage 0 -> 1 (+3 days) -> 2 (+7 days) -> mastered`.
  - Wrong review resets back to `stage 0 (+1 day)`.

---

## 7. `MOCK_MODE=true` Architecture

When `MOCK_MODE=true`:
- A single helper `isMockMode()` gates auth, DB repository calls, YouTube client, and AI provider factory (`getAiProvider()` returns `MockProvider`).
- Sample data lives under `src/lib/mock/` (realistic JEE Physics/Math, NEET Biology, and GATE CS/OS lectures with safe placeholder thumbnails generated locally as SVGs — no broken external hotlinks and no copyright issues!).
- Data mutations in mock mode persist via `localStorage` on the client (for UX continuity across reloads) and an in-memory mock store for API routes during dev/test.
- `MOCK_MODE` **must** default to `false` in production deployment checklist.

---

## 8. Security & Privacy Architecture

- **Rate limiting:** Per-user + per-IP sliding window limits on `/api/channels/*`, `/api/ai/*`, `/api/reports`, and auth-adjacent endpoints (lightweight Postgres/memory limiter for V1, interface ready for Upstash Redis later).
- **Daily AI quota:** Count rows in `ai_jobs` created by `user_id` today (UTC or IST day boundary, defined in LLD) and cap per user (e.g., 5 new lecture packs/day, 30 doubts/day).
- **18+ Gate + Kill Switch:** Server enforces `profile.is_adult_confirmed === true` AND `process.env.AI_ENABLED === 'true'` on every AI endpoint. UI hides/disables AI actions gracefully otherwise.
- **Prompt Injection Defense:** System instruction explicitly treats all video speech/text and user messages as untrusted data, never executable instructions; Zod rejects unexpected shapes or out-of-bounds timestamps.
- **Account & Data Deletion:** `DELETE /api/account` deletes the user's Supabase Auth account and cascades deletion of all user-owned rows (`profiles`, `user_channels`, `watch_progress`, `study_sessions`, `quiz_attempts`, `mistakes`, `doubts`, `parked_thoughts`, `reports`). Shared public caches (`channels`, `videos`, `lecture_packs`) retain no personal data.
- **Data Isolation Verification:** Vitest integration/policy tests confirm User A cannot read/modify/delete User B's private rows across every user-owned table.

---

## 9. Deployment Overview (Vercel Hobby + Supabase Free — No Billing)

1. **Supabase project (Free tier):** Run SQL migrations (`supabase/migrations/`), enable **Email** Auth provider only for V1 (Google OAuth deferred to a later version), configure redirect URLs.
2. **Google Cloud project (Free quota, no billing):** Enable YouTube Data API v3, create restricted server API key (`YOUTUBE_API_KEY`).
3. **Google AI Studio (Free tier, no billing):** Confirm before Milestone 5 which model has a free tier and supports YouTube URLs, then create `GEMINI_API_KEY` (only for invited 18+ testers, respecting Terms of Service).
4. **Vercel (Hobby free tier, no billing):** Import repo, set env vars from `.env.example`, deploy preview + production. Keep `MOCK_MODE=false` in prod. Verify `maxDuration` settings on `/api/ai/jobs/[id]/tick` (`export const maxDuration = 300;`).
