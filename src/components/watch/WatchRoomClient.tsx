"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Bookmark,
  BookmarkCheck,
  Clock3,
  Loader2,
  MessageCircleQuestion,
  Music2,
  Palette,
  Send,
  StickyNote,
  Type,
} from "lucide-react";
import { formatDuration } from "@/lib/utils";
import {
  getLocalVideoProgressSnapshot,
  parseLocalVideoProgress,
  subscribeToLocalVideoProgress,
  writeLocalVideoProgress,
} from "@/lib/watch/local-progress";
import { shouldPersistProgress } from "@/lib/watch/progress";
import { YouTubePlayer } from "@/components/watch/YouTubePlayer";

export interface WatchVideo {
  id: string;
  youtubeVideoId: string;
  title: string;
  channelTitle: string;
  durationSeconds: number;
  positionSeconds: number;
  completed: boolean;
  watchLater: boolean;
}

interface WatchRoomClientProps {
  video: WatchVideo;
  mockMode: boolean;
  userId: string;
}

interface Doubt {
  id: string;
  timestampSeconds: number;
  question: string;
  createdAt: string;
}

interface ParkedThought {
  id: string;
  content: string;
  createdAt: string;
}

type PanelTab = "notes" | "one-page" | "quiz" | "doubts";

const PANEL_TABS: Array<{ id: PanelTab; label: string }> = [
  { id: "notes", label: "Notes" },
  { id: "one-page", label: "One-page" },
  { id: "quiz", label: "Quiz" },
  { id: "doubts", label: "Doubts" },
];

export function WatchRoomClient({ video, mockMode, userId }: WatchRoomClientProps) {
  const localProgressSnapshot = useSyncExternalStore(
    subscribeToLocalVideoProgress,
    () => getLocalVideoProgressSnapshot(userId, video.id),
    () => null,
  );
  const localProgress = useMemo(
    () => parseLocalVideoProgress(localProgressSnapshot),
    [localProgressSnapshot],
  );
  const [positionSeconds, setPositionSeconds] = useState(video.positionSeconds);
  const [playbackDurationSeconds, setPlaybackDurationSeconds] = useState(
    video.durationSeconds,
  );
  const [watchLater, setWatchLater] = useState(video.watchLater);
  const [tab, setTab] = useState<PanelTab>("notes");
  const [ended, setEnded] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [doubts, setDoubts] = useState<Doubt[]>([]);
  const [doubtTimestamp, setDoubtTimestamp] = useState<number | null>(null);
  const [doubtText, setDoubtText] = useState("");
  const [thoughtText, setThoughtText] = useState("");
  const [thoughts, setThoughts] = useState<ParkedThought[]>([]);
  const [submittingDoubt, setSubmittingDoubt] = useState(false);
  const [submittingThought, setSubmittingThought] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const lastSavedPositionRef = useRef(video.positionSeconds);
  const lastSavedAtRef = useRef(0);
  const savingRef = useRef(false);
  const progressRef = useRef(video.positionSeconds);
  const watchLaterRef = useRef(video.watchLater);
  const doubtInputRef = useRef<HTMLTextAreaElement>(null);
  const visiblePositionSeconds = playerReady
    ? positionSeconds
    : Math.min(
        video.durationSeconds,
        localProgress?.positionSeconds ?? positionSeconds,
      );
  const visibleWatchLater = localProgress?.watchLater ?? watchLater;

  const updateLocalProgress = useCallback(
    (position: number, completed: boolean, later = watchLaterRef.current) => {
      writeLocalVideoProgress(userId, video.id, {
        positionSeconds: Math.max(0, Math.min(playbackDurationSeconds, Math.floor(position))),
        completed,
        watchLater: later,
      });
    },
    [playbackDurationSeconds, userId, video.id],
  );

  const persistProgress = useCallback(
    async (position: number, completed: boolean, force = false) => {
      const boundedPosition = Math.max(
        0,
        Math.min(playbackDurationSeconds, Math.floor(position)),
      );
      const nowMs = Date.now();
      if (
        savingRef.current ||
        (!force &&
          !shouldPersistProgress(
            lastSavedPositionRef.current,
            boundedPosition,
            lastSavedAtRef.current,
            nowMs,
          ))
      ) {
        return;
      }

      savingRef.current = true;
      setSaving(true);
      let storageError: string | null = null;
      try {
        try {
          updateLocalProgress(boundedPosition, completed);
        } catch {
          storageError = "Browser storage is unavailable; progress will only be saved to your account.";
        }
        const response = await fetch(`/api/videos/${encodeURIComponent(video.id)}/progress`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            positionSeconds: boundedPosition,
            completed,
          }),
          keepalive: force,
        });
        const data = (await response.json()) as { error?: string };
        if (!response.ok) throw new Error(data.error ?? "Could not save playback progress.");
        lastSavedPositionRef.current = boundedPosition;
        lastSavedAtRef.current = nowMs;
        setSaveError(storageError);
      } catch (error) {
        setSaveError(
          error instanceof Error ? error.message : "Could not save playback progress.",
        );
      } finally {
        savingRef.current = false;
        setSaving(false);
      }
    },
    [playbackDurationSeconds, updateLocalProgress, video.id],
  );

  const onPosition = useCallback(
    (position: number, playing: boolean) => {
      const boundedPosition = Math.max(
        0,
        Math.min(playbackDurationSeconds, Math.floor(position)),
      );
      progressRef.current = boundedPosition;
      setPositionSeconds(boundedPosition);
      if (playing) void persistProgress(boundedPosition, false);
    },
    [persistProgress, playbackDurationSeconds],
  );

  useEffect(() => {
    if (localProgress) {
      const localPosition = Math.min(
        playbackDurationSeconds,
        localProgress.positionSeconds,
      );
      progressRef.current = localPosition;
      watchLaterRef.current = localProgress.watchLater;
      lastSavedPositionRef.current = localPosition;
    }
  }, [localProgress, playbackDurationSeconds]);

  useEffect(() => {
    void fetch(`/api/doubts?videoId=${encodeURIComponent(video.id)}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        const data = (await response.json()) as { doubts?: Doubt[]; error?: string };
        if (!response.ok) throw new Error(data.error ?? "Could not load doubts.");
        const local = readLocalList<Doubt>(`aspirant:doubts:${userId}:${video.id}`);
        setDoubts(mockMode ? local : data.doubts ?? []);
      })
      .catch((error: unknown) => {
        setSaveError(error instanceof Error ? error.message : "Could not load doubts.");
      });

    void fetch("/api/parked-thoughts", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json()) as {
          thoughts?: ParkedThought[];
          error?: string;
        };
        if (!response.ok) throw new Error(data.error ?? "Could not load parked thoughts.");
        setThoughts(
          mockMode
            ? readLocalList<ParkedThought>(`aspirant:parked-thoughts:${userId}`)
            : data.thoughts ?? [],
        );
      })
      .catch((error: unknown) => {
        setSaveError(error instanceof Error ? error.message : "Could not load parked thoughts.");
      });
  }, [mockMode, userId, video.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    function saveOnHide() {
      if (document.visibilityState === "hidden") {
        void persistProgress(progressRef.current, false, true);
      }
    }
    document.addEventListener("visibilitychange", saveOnHide);
    return () => document.removeEventListener("visibilitychange", saveOnHide);
  }, [persistProgress]);

  async function toggleWatchLater() {
    const nextValue = !visibleWatchLater;
    setWatchLater(nextValue);
    watchLaterRef.current = nextValue;
    try {
      let storageError: string | null = null;
      try {
        updateLocalProgress(progressRef.current, ended, nextValue);
      } catch {
        storageError = "Browser storage is unavailable; Watch Later is saved to your account.";
      }
      const response = await fetch(
        `/api/videos/${encodeURIComponent(video.id)}/watch-later`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ watchLater: nextValue }),
        },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not update Watch Later.");
      setSaveError(storageError);
    } catch (error) {
      setWatchLater(!nextValue);
      watchLaterRef.current = !nextValue;
      setSaveError(error instanceof Error ? error.message : "Could not update Watch Later.");
    }
  }

  function captureDoubtTimestamp() {
    setDoubtTimestamp(visiblePositionSeconds);
    setTab("doubts");
    window.setTimeout(() => doubtInputRef.current?.focus(), 0);
  }

  async function submitDoubt(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (doubtTimestamp === null || !doubtText.trim()) return;
    setSubmittingDoubt(true);
    try {
      const response = await fetch("/api/doubts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId: video.id,
          timestampSeconds: doubtTimestamp,
          question: doubtText,
        }),
      });
      const data = (await response.json()) as { doubt?: Doubt; error?: string };
      if (!response.ok || !data.doubt) {
        throw new Error(data.error ?? "Could not save your timestamped doubt.");
      }
      const updated = [data.doubt, ...doubts];
      setDoubts(updated);
      if (mockMode) writeLocalList(`aspirant:doubts:${userId}:${video.id}`, updated);
      setDoubtText("");
      setDoubtTimestamp(null);
      setSaveError(null);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save your doubt.");
    } finally {
      setSubmittingDoubt(false);
    }
  }

  async function submitThought(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!thoughtText.trim()) return;
    setSubmittingThought(true);
    try {
      const response = await fetch("/api/parked-thoughts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: thoughtText }),
      });
      const data = (await response.json()) as {
        thought?: ParkedThought;
        error?: string;
      };
      if (!response.ok || !data.thought) {
        throw new Error(data.error ?? "Could not save your parked thought.");
      }
      const updated = [data.thought, ...thoughts];
      setThoughts(updated);
      if (mockMode) writeLocalList(`aspirant:parked-thoughts:${userId}`, updated);
      setThoughtText("");
      setSaveError(null);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save your thought.");
    } finally {
      setSubmittingThought(false);
    }
  }

  function handleEnded() {
    setEnded(true);
    setTab("quiz");
    void persistProgress(playbackDurationSeconds, true, true);
  }

  return (
    <div className="watch-page">
      <header className="watch-topbar">
        <Link
          href="/library"
          className="watch-back-link text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          ← Library
        </Link>
        <div className="watch-title-block">
          <h1 className="watch-title text-lg font-bold text-[var(--text-primary)]">
            {video.title}
          </h1>
          <p className="watch-subtitle text-xs text-[var(--text-secondary)]">
            {video.channelTitle}
            {mockMode && " · Mock playback uses YouTube’s public demo video; lecture details are illustrative."}
          </p>
        </div>
        <button
          type="button"
          onClick={captureDoubtTimestamp}
          className="watch-top-action inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] hover:border-[var(--accent-sage)]/50"
        >
          <MessageCircleQuestion className="h-4 w-4 text-[var(--accent-sage)]" />
          <span>I have a doubt · {formatDuration(visiblePositionSeconds)}</span>
        </button>
        <button
          type="button"
          onClick={() => void toggleWatchLater()}
          className="watch-top-action inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] hover:border-[var(--accent-amber)]/50"
        >
          {visibleWatchLater ? (
            <BookmarkCheck className="h-4 w-4 text-[var(--accent-amber)]" />
          ) : (
            <Bookmark className="h-4 w-4" />
          )}
          {visibleWatchLater ? "Saved to Watch Later" : "Watch Later"}
        </button>
      </header>

      <div className="watch-dashboard">
        <section aria-label="Lecture player" className="watch-player-cell">
          <YouTubePlayer
            videoId={mockMode ? "M7lc1UVf-VE" : video.youtubeVideoId}
            startAtSeconds={mockMode ? 0 : localProgress?.positionSeconds ?? video.positionSeconds}
            onPosition={onPosition}
            onEnded={handleEnded}
            onError={() => setSaveError("The YouTube player could not load this video. Check that it is public and embeddable.")}
            onReady={(duration) => {
              if (Number.isFinite(duration) && duration > 0) {
                setPlaybackDurationSeconds(Math.floor(duration));
              }
              setPlayerReady(true);
            }}
          />
        </section>

        <aside className="watch-notes-panel">
          <section className="watch-notes-card watch-card">
            <nav aria-label="Study panel" className="watch-panel-tabs">
              {PANEL_TABS.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  aria-current={tab === item.id ? "page" : undefined}
                  className={`px-2 py-3 text-xs font-medium ${
                    tab === item.id
                      ? "border-b-2 border-[var(--accent-amber)] text-[var(--accent-amber)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            <div className="watch-panel-content">
              {saveError && (
                <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
                  {saveError}
                </p>
              )}
              {tab === "notes" && (
                <PanelPlaceholder
                  title="Lecture notes"
                  text="AI notes will be available in a later milestone. Keep the lecture and your own study notes side by side."
                />
              )}
              {tab === "one-page" && (
                <PanelPlaceholder
                  title="One-page revision"
                  text="Your concise revision sheet will appear here after notes are added."
                />
              )}
              {tab === "quiz" && (
                <div>
                  <span className="rounded-full border border-[var(--accent-sage)]/30 bg-[var(--accent-sage)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-sage)]">
                    {ended ? "Lecture ended · AI practice" : "AI practice"}
                  </span>
                  <h2 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
                    {ended ? "Ready to review?" : "Practice panel"}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
                    {ended
                      ? "The player stays visible beside this panel, including YouTube's end screen. Quiz questions will be added in a later milestone."
                      : "When the lecture finishes, this panel will open while the official YouTube player remains visible."}
                  </p>
                  {ended && (
                    <p className="mt-3 rounded-lg bg-[var(--bg-canvas)] p-3 text-xs leading-5 text-[var(--text-muted)]">
                      The lecture player and its standard controls remain available beside the quiz panel.
                    </p>
                  )}
                </div>
              )}
              {tab === "doubts" && (
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">Timestamped doubts</h2>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Capture the current lecture moment, then save the question.
                  </p>
                  <button
                    type="button"
                    onClick={captureDoubtTimestamp}
                    className="mt-3 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Mark {formatDuration(visiblePositionSeconds)}
                  </button>
                  {doubtTimestamp !== null && (
                    <form onSubmit={(event) => void submitDoubt(event)} className="mt-3 space-y-2">
                      <p className="text-xs text-[var(--accent-sage)]">
                        Captured at {formatDuration(doubtTimestamp)}
                      </p>
                      <textarea
                        ref={doubtInputRef}
                        value={doubtText}
                        onChange={(event) => setDoubtText(event.target.value)}
                        maxLength={1000}
                        required
                        rows={3}
                        placeholder="What would you like to ask about this moment?"
                        className="w-full resize-y rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                      />
                      <button
                        type="submit"
                        disabled={!doubtText.trim() || submittingDoubt}
                        className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-sage)] px-3 py-2 text-xs font-semibold text-[#121720] disabled:opacity-50"
                      >
                        {submittingDoubt ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                        Save doubt
                      </button>
                    </form>
                  )}
                  {doubts.length > 0 ? (
                    <ul className="mt-4 space-y-2">
                      {doubts.map((doubt) => (
                        <li key={doubt.id} className="rounded-lg bg-[var(--bg-canvas)] p-3">
                          <span className="text-[11px] font-semibold text-[var(--accent-amber)]">
                            {formatDuration(doubt.timestampSeconds)}
                          </span>
                          <span className="mt-1 block text-sm text-[var(--text-secondary)]">
                            {doubt.question}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-4 text-xs text-[var(--text-muted)]">No saved doubts for this lecture yet.</p>
                  )}
                </div>
              )}
              <section className="watch-thought-parking watch-card">
                <div className="flex items-center gap-2 text-[var(--accent-amber)]">
                  <StickyNote className="h-4 w-4" />
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">Thought Parking</h2>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Jot down a distraction and return to it after your study session.
                </p>
                <form onSubmit={(event) => void submitThought(event)} className="mt-3 flex gap-2">
                  <input
                    value={thoughtText}
                    onChange={(event) => setThoughtText(event.target.value)}
                    maxLength={1000}
                    placeholder="A thought to revisit later…"
                    aria-label="Thought to park"
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                  <button
                    type="submit"
                    disabled={!thoughtText.trim() || submittingThought}
                    aria-label="Save parked thought"
                    className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-amber)] px-3 text-[#121720] disabled:opacity-50"
                  >
                    {submittingThought ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </button>
                </form>
                {thoughts.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {thoughts.slice(0, 5).map((thought) => (
                      <li key={thought.id} className="rounded-lg bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-secondary)]">
                        {thought.content}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </section>
        </aside>

        <section className="watch-clock-panel watch-card">
          <div>
            <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
              <Clock3 className="h-4 w-4 text-[var(--accent-amber)]" />
              <span>Study clock</span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {formatDuration(visiblePositionSeconds)} / {formatDuration(playbackDurationSeconds)}
              <span aria-live="polite">
                {" · "}
                {saving ? "Saving progress" : playerReady ? "Progress saved as you watch" : "Connecting to player"}
              </span>
            </p>
          </div>
          <time className="watch-clock-digits font-mono font-semibold tabular-nums text-[var(--text-primary)]">
            {now?.toLocaleTimeString() ?? "--:--:--"}
          </time>
        </section>

        <section className="watch-shortcuts-panel watch-card">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Study comforts
          </h2>
          <div className="watch-shortcuts">
            <button type="button" disabled aria-label="Theme controls coming soon">
              <Palette className="h-4 w-4" />
              <span>Theme</span>
              <small>Coming soon</small>
            </button>
            <button type="button" disabled aria-label="Font controls coming soon">
              <Type className="h-4 w-4" />
              <span>Font</span>
              <small>Coming soon</small>
            </button>
            <button type="button" disabled aria-label="Music controls coming soon">
              <Music2 className="h-4 w-4" />
              <span>Music</span>
              <small>Coming soon</small>
            </button>
          </div>
        </section>
      </div>

      <div className="sr-only" aria-live="polite">
        {saving ? "Saving progress" : ""}
      </div>
    </div>
  );
}

function PanelPlaceholder({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">{text}</p>
    </div>
  );
}

function readLocalList<T>(key: string): T[] {
  const value = window.localStorage.getItem(key);
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    window.localStorage.removeItem(key);
    return [];
  }
}

function writeLocalList<T>(key: string, value: T[]) {
  window.localStorage.setItem(key, JSON.stringify(value));
}
