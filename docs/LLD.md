# Aspirant — Low-Level Design (LLD)

> **Plain-English summary:** This is the engineering blueprint — exact folders, database tables, security rules (RLS), AI data formats (Zod schemas), API endpoints, and algorithms we will build milestone by milestone.

---

## 1. Folder Structure

```text
aspirant/
├── docs/
│   ├── PRD.md
│   ├── HLD.md
│   ├── LLD.md
│   └── TASKS.md
├── public/
│   ├── audio/                  # Licensed royalty-free ambient tracks (off by default)
│   └── mock/                   # Local SVG thumbnails for MOCK_MODE (zero broken links)
├── supabase/
│   └── migrations/
│       └── 0001_initial_schema.sql
├── src/
│   ├── proxy.ts                # Next.js 16 proxy (replaces middleware.ts) for Supabase getClaims()
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css         # Theme tokens, cozy desk styles, @media print PDF styles
│   │   ├── page.tsx            # Landing page
│   │   ├── (legal)/
│   │   │   ├── privacy/page.tsx
│   │   │   └── terms/page.tsx
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx      # Email + password only in V1 (Google login later)
│   │   │   ├── signup/page.tsx
│   │   │   └── auth/callback/route.ts  # Email verification callback (supports OAuth later)
│   │   ├── onboarding/page.tsx
│   │   ├── (app)/
│   │   │   ├── layout.tsx      # App shell (top bar, sidebar, Continue card)
│   │   │   ├── library/page.tsx
│   │   │   ├── playlists/page.tsx
│   │   │   ├── watch/[videoId]/page.tsx
│   │   │   ├── mistakes/page.tsx
│   │   │   ├── calendar/page.tsx
│   │   │   └── settings/page.tsx   # Profile, language, theme, font, delete account
│   │   └── api/
│   │       ├── channels/
│   │       │   ├── resolve/route.ts    # POST: validate URL/@handle & return confirm card
│   │       │   ├── route.ts            # GET/POST: list or save user channel
│   │       │   ├── refresh/route.ts    # POST: refresh stale (>1h) or manual refresh
│   │       │   └── [id]/
│   │       │       ├── route.ts        # DELETE: unsubscribe user from channel
│   │       │       └── load-older/route.ts
│   │       ├── videos/
│   │       │   ├── route.ts            # GET: local DB search/filter across user's channels
│   │       │   └── [id]/
│   │       │       ├── progress/route.ts   # PUT: save watch progress
│   │       │       └── watch-later/route.ts
│   │       ├── sessions/
│   │       │   ├── route.ts            # GET/POST: list or start study session
│   │       │   └── [id]/route.ts       # PATCH: heartbeat/end session summary
│   │       ├── ai/
│   │       │   ├── lecture-pack/route.ts   # POST: get cached or queue ai_job
│   │       │   ├── jobs/[id]/
│   │       │   │   ├── route.ts            # GET: job status & progress
│   │       │   │   └── tick/route.ts       # POST: execute one resumable chunk/merge step
│   │       │   └── doubt/route.ts          # POST: answer doubt from stored lecture pack
│   │       ├── quiz/
│   │       │   └── attempt/route.ts        # POST: grade quiz & update mistakes table
│   │       ├── mistakes/
│   │       │   ├── route.ts                # GET: due & upcoming mistakes
│   │       │   └── [id]/review/route.ts    # POST: submit review result (+1/+3/+7d)
│   │       ├── doubts/route.ts             # GET/POST timestamped doubts
│   │       ├── parked-thoughts/route.ts    # GET/POST/DELETE thought parking
│   │       ├── reports/route.ts            # POST: report AI mistake
│   │       └── account/route.ts            # DELETE: full account & data deletion
│   ├── components/
│   │   ├── ui/                 # Accessible primitives (button, dialog, tabs, toast)
│   │   ├── library/            # VideoCard, ChannelConfirmCard, LibrarySidebar
│   │   ├── watch/              # YouTubePlayer, NotesPanel, DoubtChat, QuizPanel, ThoughtParking
│   │   ├── study/              # Clock, Timer, FocusModeBar, CozyDeskScene, Candle, Plant, Calendar
│   │   └── mistakes/           # MistakeCard, ReviewDialog
│   └── lib/
│       ├── env.ts              # Zod-validated env vars & isMockMode() / isAiEnabled()
│       ├── supabase/
│       │   ├── client.ts       # createBrowserClient
│       │   ├── server.ts       # createServerClient (cookies())
│       │   └── admin.ts        # Service role client (server-only, import 'server-only')
│       ├── youtube/
│       │   ├── client.ts       # Server-only YouTube Data API v3 wrapper
│       │   ├── parse.ts        # URL/@handle parser & ISO-8601 duration parser
│       │   └── sync.ts         # Incremental refresh & 30-day staleness logic
│       ├── ai/
│       │   ├── provider.ts     # AiProvider interface & factory
│       │   ├── gemini.ts       # GeminiProvider (@google/genai)
│       │   ├── mock.ts         # MockProvider
│       │   ├── schemas.ts      # Zod v4 schemas (LecturePack, DoubtAnswer, GradeResult)
│       │   ├── prompts.ts      # Grounded prompts with prompt-injection defenses
│       │   ├── chunking.ts     # 15-min clip calculator & lecture pack merger
│       │   └── jobs.ts         # Resumable job step runner
│       ├── quiz/
│       │   ├── grader.ts       # Deterministic MCQ/MSQ/Numerical grader
│       │   └── spaced-rep.ts   # +1, +3, +7 day mistake scheduler
│       ├── security/
│       │   ├── rate-limit.ts   # Per-user/IP sliding window limiter
│       │   └── auth.ts         # requireUser(), requireAdultForAi()
│       ├── mock/
│       │   └── seed.ts         # Sample channels, videos, lecture pack, sessions
│       └── utils.ts            # formatDuration, formatTimestamp, cn()
├── tests/                      # Vitest test suites
├── .env.example
├── next.config.ts
├── tsconfig.json
└── package.json
```

---

## 2. Database Schema (All 13 Core Tables + RLS)

Every table enables Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`).
Helper convention: `auth.uid()` is Supabase's built-in function returning the currently logged-in user's UUID.

### 2.1 Shared Cache Tables (No personal data)
1. **`channels`**
   - `id` `uuid PK default gen_random_uuid()`
   - `youtube_channel_id` `text unique not null`
   - `handle` `text`
   - `title` `text not null`
   - `thumbnail_url` `text`
   - `uploads_playlist_id` `text not null`
   - `next_page_token` `text` (for "Load older")
   - `playlists_json` `jsonb default '[]'` (cached chapter playlists from `playlists.list`)
   - `last_checked_at` `timestamptz`
   - `fetched_at` `timestamptz not null default now()` (30-day policy tracker)
   - *RLS:* `SELECT` allowed for `authenticated`; `INSERT/UPDATE/DELETE` denied for regular users (server admin client only).

2. **`videos`**
   - `id` `uuid PK default gen_random_uuid()`
   - `youtube_video_id` `text unique not null`
   - `channel_id` `uuid not null references channels(id) on delete cascade`
   - `title` `text not null`
   - `description_snippet` `text`
   - `thumbnail_url` `text`
   - `published_at` `timestamptz not null`
   - `duration_seconds` `integer not null check (duration_seconds >= 0)`
   - `is_embeddable` `boolean not null default true`
   - `privacy_status` `text not null default 'public'`
   - `is_short_heuristic` `boolean generated always as (duration_seconds <= 180) stored`
   - `playlist_ids` `text[] not null default '{}'`
   - `fetched_at` `timestamptz not null default now()` (30-day policy tracker)
   - *Index:* `(channel_id, published_at desc)`, `(fetched_at)`.
   - *RLS:* `SELECT` allowed for `authenticated` where `is_embeddable = true and privacy_status = 'public'`; writes via server admin client only.

3. **`lecture_packs`** (shared cache per video + exam + language)
   - `id` `uuid PK default gen_random_uuid()`
   - `video_id` `uuid not null references videos(id) on delete cascade`
   - `exam` `text not null check (exam in ('JEE','NEET','GATE'))`
   - `language` `text not null check (language in ('Hinglish','English','Hindi'))`
   - `model_id` `text not null`
   - `pack_json` `jsonb not null` (validated against `LecturePackSchema`)
   - `created_at` `timestamptz not null default now()`
   - `unique (video_id, exam, language)`
   - *RLS:* `SELECT` allowed for `authenticated`; writes via server admin client only.

### 2.2 User-Owned Tables (Strict `user_id = auth.uid()`)
4. **`profiles`**
   - `id` `uuid PK references auth.users(id) on delete cascade`
   - `display_name` `text not null`
   - `exam` `text check (exam in ('JEE','NEET','GATE'))`
   - `note_language` `text not null default 'Hinglish' check (note_language in ('Hinglish','English','Hindi'))`
   - `is_adult_confirmed` `boolean not null default false`
   - `adult_confirmed_at` `timestamptz`
   - `onboarding_completed` `boolean not null default false`
   - `theme_mood` `text not null default 'warm_night' check (theme_mood in ('warm_night','midnight_rain','soft_morning'))`
   - `font_choice` `text not null default 'sans' check (font_choice in ('sans','serif','mono'))`
   - `total_focus_minutes` `integer not null default 0` (drives plant growth)
   - `hide_shorts` `boolean not null default true`
   - `created_at` `timestamptz default now()`, `updated_at` `timestamptz default now()`
   - *RLS:* `SELECT/INSERT/UPDATE/DELETE` only where `id = auth.uid()`.

5. **`user_channels`**
   - `id` `uuid PK default gen_random_uuid()`
   - `user_id` `uuid not null references profiles(id) on delete cascade`
   - `channel_id` `uuid not null references channels(id) on delete cascade`
   - `created_at` `timestamptz default now()`
   - `unique (user_id, channel_id)`
   - *App rule:* Max 5 channels enforced in API route & DB trigger/check.
   - *RLS:* `user_id = auth.uid()`.

6. **`watch_progress`**
   - `id` `uuid PK default gen_random_uuid()`
   - `user_id` `uuid not null references profiles(id) on delete cascade`
   - `video_id` `uuid not null references videos(id) on delete cascade`
   - `position_seconds` `integer not null default 0`
   - `completed` `boolean not null default false`
   - `watch_later` `boolean not null default false`
   - `last_watched_at` `timestamptz not null default now()`
   - `unique (user_id, video_id)`
   - *RLS:* `user_id = auth.uid()`.

7. **`study_sessions`**
   - `id` `uuid PK default gen_random_uuid()`
   - `user_id` `uuid not null references profiles(id) on delete cascade`
   - `goal` `text not null`
   - `planned_minutes` `integer not null check (planned_minutes in (25, 50, 90))`
   - `focused_minutes` `integer not null default 0`
   - `tab_exits` `integer not null default 0`
   - `lectures_count` `integer not null default 0`
   - `mistakes_count` `integer not null default 0`
   - `plant_growth_delta` `integer not null default 0`
   - `started_at` `timestamptz not null default now()`
   - `ended_at` `timestamptz`
   - *RLS:* `user_id = auth.uid()`.

8. **`ai_jobs`**
   - `id` `uuid PK default gen_random_uuid()`
   - `user_id` `uuid not null references profiles(id) on delete cascade`
   - `video_id` `uuid not null references videos(id) on delete cascade`
   - `exam` `text not null check (exam in ('JEE','NEET','GATE'))`
   - `language` `text not null check (language in ('Hinglish','English','Hindi'))`
   - `status` `text not null default 'queued' check (status in ('queued','processing','merging','done','failed'))`
   - `total_chunks` `integer not null default 1`
   - `completed_chunks` `integer not null default 0`
   - `chunk_results` `jsonb not null default '[]'`
   - `attempts` `integer not null default 0`
   - `max_attempts` `integer not null default 3`
   - `locked_until` `timestamptz` (prevents two tabs running same chunk)
   - `error_message` `text`
   - `lecture_pack_id` `uuid references lecture_packs(id)`
   - `created_at` `timestamptz default now()`, `updated_at` `timestamptz default now()`
   - *Index:* `(user_id, created_at desc)` for daily quota check.
   - *RLS:* `SELECT` only where `user_id = auth.uid()`; `INSERT/UPDATE` via server API/admin client after verifying user + daily limit + 18+ flag.

9. **`quiz_attempts`**
   - `id` `uuid PK default gen_random_uuid()`
   - `user_id` `uuid not null references profiles(id) on delete cascade`
   - `video_id` `uuid not null references videos(id) on delete cascade`
   - `lecture_pack_id` `uuid references lecture_packs(id) on delete set null`
   - `study_session_id` `uuid references study_sessions(id) on delete set null`
   - `answers_json` `jsonb not null` (array of `{ questionId, userAnswer, isCorrect, startSeconds }`)
   - `score` `integer not null`
   - `total` `integer not null`
   - `created_at` `timestamptz default now()`
   - *RLS:* `user_id = auth.uid()`.

10. **`mistakes`**
    - `id` `uuid PK default gen_random_uuid()`
    - `user_id` `uuid not null references profiles(id) on delete cascade`
    - `video_id` `uuid not null references videos(id) on delete cascade`
    - `lecture_pack_id` `uuid references lecture_packs(id) on delete set null`
    - `question_id` `text not null`
    - `concept` `text not null`
    - `question_snapshot` `jsonb not null` (keeps question readable even if pack updates)
    - `start_seconds` `integer not null`
    - `stage` `integer not null default 0 check (stage between 0 and 3)` (`0 -> +1d`, `1 -> +3d`, `2 -> +7d`, `3 -> mastered`)
    - `next_review_at` `timestamptz not null`
    - `last_reviewed_at` `timestamptz`
    - `times_wrong` `integer not null default 1`
    - `created_at` `timestamptz default now()`
    - `unique (user_id, video_id, question_id)`
    - *RLS:* `user_id = auth.uid()`.

11. **`doubts`**
    - `id` `uuid PK default gen_random_uuid()`
    - `user_id` `uuid not null references profiles(id) on delete cascade`
    - `video_id` `uuid not null references videos(id) on delete cascade`
    - `timestamp_seconds` `integer not null`
    - `question` `text not null`
    - `answer` `text` (filled when asked via Doubt Chat)
    - `cited_seconds` `integer[] default '{}'`
    - `covered_in_lecture` `boolean`
    - `created_at` `timestamptz default now()`
    - *RLS:* `user_id = auth.uid()`.

12. **`parked_thoughts`**
    - `id` `uuid PK default gen_random_uuid()`
    - `user_id` `uuid not null references profiles(id) on delete cascade`
    - `study_session_id` `uuid references study_sessions(id) on delete set null`
    - `content` `text not null`
    - `reviewed` `boolean not null default false`
    - `created_at` `timestamptz default now()`
    - *RLS:* `user_id = auth.uid()`.

13. **`reports`**
    - `id` `uuid PK default gen_random_uuid()`
    - `user_id` `uuid not null references profiles(id) on delete cascade`
    - `lecture_pack_id` `uuid references lecture_packs(id) on delete set null`
    - `target_type` `text not null check (target_type in ('section','formula','one_page','qa','quiz'))`
    - `target_id` `text`
    - `reason` `text not null`
    - `created_at` `timestamptz default now()`
    - *RLS:* `INSERT/SELECT` only where `user_id = auth.uid()`.

---

## 3. `AiProvider` Interface & Zod v4 Schemas

```ts
// src/lib/ai/provider.ts
export interface VideoSegmentInput {
  youtubeUrl: string;
  title: string;
  durationSeconds: number;
  startSeconds: number;
  endSeconds: number;
  exam: 'JEE' | 'NEET' | 'GATE';
  language: 'Hinglish' | 'English' | 'Hindi';
}

export interface AiProvider {
  readonly name: string;
  generateSegmentPack(input: VideoSegmentInput): Promise<LectureSegment>;
  mergeLecturePack(params: {
    segments: LectureSegment[];
    title: string;
    durationSeconds: number;
    exam: 'JEE' | 'NEET' | 'GATE';
    language: 'Hinglish' | 'English' | 'Hindi';
  }): Promise<LecturePack>;
  answerDoubt(params: {
    pack: LecturePack;
    question: string;
    timestampSeconds: number;
    language: 'Hinglish' | 'English' | 'Hindi';
  }): Promise<DoubtAnswer>;
  gradeAnswer(params: {
    question: QuizQuestion;
    userAnswer: string | string[] | number;
  }): Promise<GradeResult>;
}
```

### `LecturePackSchema` (Zod v4 — highlights)
- `overview`: `z.string().min(20).max(1200)`
- `sections`: `z.array(SectionSchema).min(1)` — each has `title`, `startSeconds` (`int`, `>= 0`, `<= durationSeconds`), `explanation`, `keyPoints[]`, `fromGeneralKnowledge: boolean`
- `formulas`: `z.array(FormulaSchema)` — each has `expression`, `meaning`, `units`, `startSeconds`
- `onePage`: `{ headline, coreIdeas[], formulaCheatSheet[], commonTraps[], quickChecklist[] }`
- `importantQA`: `z.array({ question, answer, startSeconds, fromGeneralKnowledge })`
- `quiz`: `z.array(QuizQuestionSchema).min(5)` — each has:
  - `id`: string
  - `label`: `z.literal('AI practice')`
  - `type`: `'mcq' | 'msq' | 'numerical'` (validated against exam: NEET only `'mcq'`; JEE `'mcq' | 'numerical'`; GATE `'mcq' | 'msq' | 'numerical'`)
  - `prompt`: string
  - `options`: string[] (required for mcq/msq)
  - `correctAnswer`: string | string[] | number
  - `numericalTolerance`: optional number
  - `explanation`: string
  - `startSeconds`: int in `[0, durationSeconds]`
  - `concept`: string
- `uncertainties`: `z.array(z.string())` (places where audio/board was unclear or inaudible)

**Validation & single retry:** After parsing model JSON with `LecturePackSchema` and checking every `startSeconds <= durationSeconds` + exam question-type rules, if validation fails we send **one repair/retry call** with the Zod error summary. If it fails again, the job moves to `failed` with a readable error message.

---

## 4. Environment Variables (`.env.example`)

```dotenv
# Public (safe for browser)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

# Server-only secrets (NEVER prefix with NEXT_PUBLIC_)
SUPABASE_SECRET_KEY=
YOUTUBE_API_KEY=
GEMINI_API_KEY=
# Confirm before Milestone 5 which model has a free tier (no billing) and supports YouTube URLs
GEMINI_MODEL=

# Feature flags
AI_ENABLED=false
MOCK_MODE=true
```

---

## 5. Key Algorithms

### 5.1 Parsing YouTube Channel Input
Accepts:
- `https://www.youtube.com/@handle`
- `https://www.youtube.com/channel/UC...`
- `@handle`
- `UC...` (24-char channel ID)
Rejects arbitrary URLs, query strings that aren't YouTube domains, video links (with a helpful message telling the user to paste the channel URL). Calls `channels.list?part=snippet,contentDetails&forHandle=...` or `&id=...`.

### 5.2 Incremental Channel Refresh
1. Skip if `last_checked_at > now() - 1 hour` (unless manual Refresh button clicked, with a 60s cooldown per channel).
2. Call `playlistItems.list(uploads_playlist_id, maxResults=50)`.
3. Collect video IDs until encountering a `youtube_video_id` already present in `videos` with `fetched_at > now() - 30 days`.
4. Batch unknown/stale IDs (chunks of 50) into `videos.list(part=snippet,contentDetails,status)`.
5. Filter out `privacyStatus !== 'public'` or `status.embeddable === false`.
6. Parse ISO-8601 `duration` (`PT1H12M30S` → `4350` seconds).
7. Upsert into `videos` with `fetched_at = now()`.
8. Store `nextPageToken` only if not already exhausted (used by **"Load older"**).

### 5.3 Quiz Grading & Mistake Spaced Repetition
- **MCQ:** case-insensitive trimmed exact match.
- **MSQ (GATE):** exact set equality between sorted unique selected options and correct options.
- **Numerical:** `Math.abs(userNum - correctNum) <= (tolerance ?? Math.max(0.01, Math.abs(correctNum) * 0.01))`.
- **Mistake interval schedule:**
  - Wrong answer: `stage = 0`, `next_review_at = addDays(now, 1)`.
  - Review passed at `stage 0`: `stage = 1`, `next_review_at = addDays(now, 3)`.
  - Review passed at `stage 1`: `stage = 2`, `next_review_at = addDays(now, 7)`.
  - Review passed at `stage 2`: `stage = 3` (mastered, `next_review_at = addDays(now, 365)` or filtered out).

### 5.4 Rate Limits & Daily Quotas (V1 Defaults)
- General API routes: 60 req/min/user.
- Channel resolve / refresh: 10 req/min/user.
- AI lecture pack generation: **5 jobs/day/user** (shared cache hits do **not** count against limit!).
- AI doubt chat: **30 questions/day/user**.
- Reports: 20/day/user.

---

## 6. Focus Mode & Study Room State Machine

- Uses `document.documentElement.requestFullscreen()` on session start (with graceful fallback if browser rejects).
- Tracks `visibilitychange` (`document.hidden`) and `window.blur` while session is active and not paused:
  - Debounces double-fires (e.g., tab switch fires both `blur` and `visibilitychange` within 100ms → count as **1** exit).
  - Shows a calm warning toast and increments `tab_exits`.
- `beforeunload` handler prompts browser warning if a session is running.
- Always provides **"Exit Focus"** button with a confirmation dialog.
- Note in UI copy: *"Focus Mode helps keep you aware of tab switches — it cannot lock your computer."*

---

## 7. Testing Strategy (Vitest)

- **Unit tests:**
  - YouTube URL/`@handle` parser & ISO-8601 duration parser.
  - Incremental refresh stopping condition & 30-day staleness filter.
  - `LecturePackSchema` validation, timestamp bounds check, exam-format check, single retry.
  - Chunk calculator (15-min clips) & merger.
  - Deterministic quiz grader (MCQ, MSQ, numerical tolerance).
  - Spaced repetition scheduler (+1, +3, +7 days).
  - Rate limiter & 18+ AI gate helpers.
  - `MockProvider` contract conformance.
- **Security / isolation tests:**
  - Verify server auth helpers reject unauthenticated requests and unconfirmed <18 AI requests.
  - SQL/RLS policy checklist test script verifying User A cannot read/write User B's rows on all 10 user-owned tables.
- **Accessibility & smoke checks:**
  - Keyboard navigation, focus rings, contrast ratios, `prefers-reduced-motion` CSS verification, browser verification after every milestone.
