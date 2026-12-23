"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Clapperboard,
  Clock3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { formatDuration, getProgressPercent } from "@/lib/utils";
import {
  filterLibraryVideos,
  mergeLocalVideoProgress,
  type LibraryView,
} from "@/lib/watch/library";
import { readLocalVideoProgress } from "@/lib/watch/local-progress";

interface LibraryChannel {
  id: string;
  youtubeChannelId: string;
  handle: string | null;
  title: string;
  thumbnailUrl: string | null;
  playlists: Array<{ id: string; title: string; thumbnailUrl?: string | null }>;
  nextPageToken: string | null;
}

interface LibraryVideo {
  id: string;
  youtubeVideoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  thumbnailUrl: string | null;
  publishedAt: string;
  durationSeconds: number;
  positionSeconds: number;
  completed: boolean;
  watchLater: boolean;
  isShortHeuristic: boolean;
  playlistIds: string[];
}

interface LibraryClientProps {
  userId: string;
  displayName: string;
  exam: string | null;
  noteLanguage: string;
  initialHideShorts: boolean;
}

export function LibraryClient({
  userId,
  displayName,
  exam,
  noteLanguage,
  initialHideShorts,
}: LibraryClientProps) {
  const [channels, setChannels] = useState<LibraryChannel[]>([]);
  const [videos, setVideos] = useState<LibraryVideo[]>([]);
  const [continueVideo, setContinueVideo] = useState<LibraryVideo | null>(null);
  const [view, setView] = useState<LibraryView>("all");
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [hideShorts, setHideShorts] = useState(initialHideShorts);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [channelInput, setChannelInput] = useState("");
  const [preview, setPreview] = useState<{
    youtubeChannelId: string;
    handle: string | null;
    title: string;
    thumbnailUrl: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const loadChannels = useCallback(async () => {
    const response = await fetch("/api/channels", { cache: "no-store" });
    const data = (await response.json()) as {
      channels?: LibraryChannel[];
      error?: string;
    };
    if (!response.ok) throw new Error(data.error ?? "Could not load channels.");
    setChannels(data.channels ?? []);
  }, []);

  const loadVideos = useCallback(async () => {
    const parameters = new URLSearchParams();
    if (query.trim()) parameters.set("q", query.trim());
    if (selectedChannelId) parameters.set("channelId", selectedChannelId);

    const response = await fetch(`/api/videos?${parameters.toString()}`, {
      cache: "no-store",
    });
    const data = (await response.json()) as {
      videos?: LibraryVideo[];
      continueVideo?: LibraryVideo | null;
      channels?: LibraryChannel[];
      quotaFallback?: boolean;
      error?: string;
    };
    if (!response.ok) throw new Error(data.error ?? "Could not load videos.");
    const applyLocalProgress = (video: LibraryVideo) => {
      try {
        return mergeLocalVideoProgress(
          video,
          readLocalVideoProgress(userId, video.id),
        );
      } catch {
        setError("Browser storage is unavailable; showing server-saved playback progress.");
        return video;
      }
    };
    const mergedVideos = (data.videos ?? []).map(applyLocalProgress);
    setVideos(filterLibraryVideos(mergedVideos, view, selectedPlaylistId));
    setContinueVideo(
      mergedVideos.find((video) => video.positionSeconds > 0 && !video.completed) ??
        (data.continueVideo ? applyLocalProgress(data.continueVideo) : null),
    );
    if (data.channels) setChannels(data.channels);
    if (data.quotaFallback) {
      setNotice("YouTube quota is exhausted right now. These are your cached videos.");
    }
  }, [query, selectedChannelId, selectedPlaylistId, userId, view]);

  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        await loadChannels();
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load channels.");
      }
    }
    void initialize();
    return () => {
      active = false;
    };
  }, [loadChannels]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void loadVideos()
        .catch((loadError: unknown) => {
          if (active) setError(loadError instanceof Error ? loadError.message : "Could not load videos.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadVideos]);

  const playlistOptions = useMemo(() => {
    const options = new Map<string, string>();
    for (const channel of channels) {
      for (const playlist of channel.playlists) options.set(playlist.id, playlist.title);
    }
    for (const video of videos) {
      for (const id of video.playlistIds) {
        if (!options.has(id)) options.set(id, id);
      }
    }
    return Array.from(options, ([id, title]) => ({ id, title }));
  }, [channels, videos]);

  async function refreshLibrary() {
    setRefreshing(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/channels/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          selectedChannelId ? { channelId: selectedChannelId } : {},
        ),
      });
      const data = (await response.json()) as {
        error?: string;
        message?: string;
        quotaFallback?: boolean;
      };
      if (!response.ok) throw new Error(data.error ?? "Could not refresh the library.");
      setNotice(data.message ?? null);
      await loadVideos();
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : "Could not refresh the library.");
    } finally {
      setRefreshing(false);
    }
  }

  async function resolveChannel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setAdding(true);
    try {
      const response = await fetch("/api/channels/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: channelInput }),
      });
      const data = (await response.json()) as {
        channel?: typeof preview;
        error?: string;
      };
      if (!response.ok || !data.channel) {
        throw new Error(data.error ?? "Could not find that channel.");
      }
      setPreview(data.channel);
    } catch (resolveError) {
      setError(resolveError instanceof Error ? resolveError.message : "Could not find that channel.");
    } finally {
      setAdding(false);
    }
  }

  async function confirmChannel() {
    if (!channelInput.trim()) return;
    setAdding(true);
    setError(null);
    try {
      const response = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: channelInput }),
      });
      const data = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) throw new Error(data.error ?? "Could not add that channel.");
      setChannelInput("");
      setPreview(null);
      setNotice(data.message ?? "Channel added. Its videos are being added to your library.");
      await loadChannels();
      await loadVideos();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not add that channel.");
    } finally {
      setAdding(false);
    }
  }

  async function removeChannel(channel: LibraryChannel) {
    if (!window.confirm(`Remove ${channel.title} from your library?`)) return;
    setError(null);
    try {
      const response = await fetch(`/api/channels/${encodeURIComponent(channel.id)}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not remove that channel.");
      if (selectedChannelId === channel.id) {
        setSelectedChannelId(null);
        setView("all");
      }
      await loadChannels();
      await loadVideos();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Could not remove that channel.");
    }
  }

  async function toggleShorts(checked: boolean) {
    setHideShorts(checked);
    const response = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hideShorts: checked }),
    });
    if (!response.ok) {
      setHideShorts(!checked);
      setError("Could not save your Shorts preference.");
      return;
    }
    await loadVideos();
  }

  async function loadOlder() {
    if (!selectedChannelId) return;
    setLoadingOlder(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/channels/${encodeURIComponent(selectedChannelId)}/load-older`,
        { method: "POST" },
      );
      const data = (await response.json()) as {
        error?: string;
        message?: string;
        hasMore?: boolean;
      };
      if (!response.ok) throw new Error(data.error ?? "Could not load older videos.");
      setNotice(data.message ?? (data.hasMore ? "Older videos loaded." : "No more videos to load."));
      await loadVideos();
      await loadChannels();
    } catch (olderError) {
      setError(olderError instanceof Error ? olderError.message : "Could not load older videos.");
    } finally {
      setLoadingOlder(false);
    }
  }

  function chooseView(nextView: LibraryView) {
    setView(nextView);
    setSelectedChannelId(null);
    setSelectedPlaylistId(null);
  }

  const viewTitle = view === "continue"
    ? "Continue watching"
    : view === "watch-later"
      ? "Watch later"
      : view === "playlists"
        ? "Playlists"
        : view === "playlist"
          ? playlistOptions.find((playlist) => playlist.id === selectedPlaylistId)?.title ?? "Playlists"
          : channels.find((channel) => channel.id === selectedChannelId)?.title ?? "All videos";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[var(--border-subtle)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-[var(--accent-sage)]">
            Your quiet corner
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Welcome, {displayName}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {exam ? <>Exam: <strong className="text-[var(--text-primary)]">{exam}</strong> · </> : null}
            Notes: <strong className="text-[var(--text-primary)]">{noteLanguage}</strong>
            {" · "}{channels.length} chosen {channels.length === 1 ? "channel" : "channels"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={hideShorts}
              onChange={(event) => void toggleShorts(event.target.checked)}
              className="accent-[#e9b86b]"
            />
            Hide videos ≤ 3 min
          </label>
          <button
            type="button"
            onClick={() => void refreshLibrary()}
            disabled={refreshing || channels.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-sage)]/60 disabled:opacity-50"
          >
            {refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </button>
        </div>
      </div>

      {continueVideo && (
        <section className="flex flex-col gap-3 rounded-xl border border-[var(--accent-amber)]/30 bg-[var(--accent-amber)]/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
              Continue where you left off
            </p>
            <h2 className="mt-1 truncate text-sm font-semibold text-[var(--text-primary)]">
              {continueVideo.title}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {continueVideo.channelTitle} · {getProgressPercent(continueVideo.positionSeconds, continueVideo.durationSeconds)}% watched
            </p>
          </div>
          <Link
            href={`/watch/${encodeURIComponent(continueVideo.id)}`}
            className="shrink-0 rounded-lg bg-[var(--accent-amber)] px-4 py-2 text-center text-sm font-semibold text-[#121720] hover:bg-[var(--accent-amber-hover)]"
          >
            Resume lecture
          </Link>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="space-y-5 lg:border-r lg:border-[var(--border-subtle)] lg:pr-5" aria-label="Library filters">
          <nav className="space-y-1">
            <SidebarButton active={view === "all" && !selectedChannelId} onClick={() => chooseView("all")}>
              All
            </SidebarButton>
            <SidebarButton active={view === "playlists"} onClick={() => chooseView("playlists")}>
              <Clapperboard className="h-4 w-4" /> Playlists
            </SidebarButton>
            <SidebarButton active={view === "continue"} onClick={() => chooseView("continue")}>
              <Clock3 className="h-4 w-4" /> Continue watching
            </SidebarButton>
            <SidebarButton active={view === "watch-later"} onClick={() => chooseView("watch-later")}>
              <Check className="h-4 w-4" /> Watch later
            </SidebarButton>
          </nav>

          <div>
            <div className="mb-2 flex items-center justify-between px-3">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Your channels
              </h2>
              <span className="text-[11px] text-[var(--text-muted)]">{channels.length}/5</span>
            </div>
            <div className="space-y-1">
              {channels.map((channel) => (
                <div key={channel.id} className="group flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setView("channel");
                      setSelectedChannelId(channel.id);
                    }}
                    className={`min-w-0 flex-1 truncate rounded-lg px-3 py-2 text-left text-sm ${
                      selectedChannelId === channel.id
                        ? "bg-[var(--accent-amber)]/10 font-medium text-[var(--accent-amber)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {channel.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeChannel(channel)}
                    aria-label={`Remove ${channel.title}`}
                    className="rounded p-1.5 text-[var(--text-muted)] opacity-0 hover:text-rose-300 group-hover:opacity-100 focus:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {channels.length === 0 && (
                <p className="px-3 py-2 text-xs text-[var(--text-muted)]">Add a channel to begin.</p>
              )}
            </div>
          </div>

          {view === "playlists" && (
            <div>
              <h2 className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Cached playlists
              </h2>
              <div className="space-y-1">
                {playlistOptions.map((playlist) => (
                  <button
                    type="button"
                    key={playlist.id}
                    onClick={() => {
                      setSelectedPlaylistId(playlist.id);
                      setView("playlist");
                      setSelectedChannelId(null);
                    }}
                    className={`block w-full truncate rounded-lg px-3 py-2 text-left text-xs ${
                      selectedPlaylistId === playlist.id
                        ? "bg-[var(--accent-amber)]/10 text-[var(--accent-amber)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]"
                    }`}
                  >
                    {playlist.title}
                  </button>
                ))}
                {playlistOptions.length === 0 && (
                  <p className="px-3 py-2 text-xs text-[var(--text-muted)]">
                    Playlist names appear after a channel refresh.
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={(event) => void resolveChannel(event)} className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <label htmlFor="library-channel-input" className="px-1 text-xs font-medium text-[var(--text-secondary)]">
              Add a channel
            </label>
            <input
              id="library-channel-input"
              value={channelInput}
              onChange={(event) => {
                setChannelInput(event.target.value);
                setPreview(null);
              }}
              maxLength={200}
              placeholder="@handle or channel URL"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <button
              type="submit"
              disabled={adding || !channelInput.trim() || channels.length >= 5}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent-amber)] px-3 py-2 text-xs font-semibold text-[#121720] disabled:opacity-50"
            >
              {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
              Find channel
            </button>
          </form>

          {preview && (
            <div className="rounded-xl border border-[var(--accent-sage)]/40 bg-[var(--accent-sage)]/8 p-3">
              <div className="flex items-center gap-2">
                {preview.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview.thumbnailUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                ) : null}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{preview.title}</p>
                  <p className="truncate text-xs text-[var(--text-muted)]">{preview.handle ?? preview.youtubeChannelId}</p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void confirmChannel()}
                  disabled={adding}
                  className="flex-1 rounded-lg bg-[var(--accent-sage)] px-2 py-1.5 text-xs font-semibold text-[#121720] disabled:opacity-50"
                >
                  <Plus className="mr-1 inline h-3.5 w-3.5" /> Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  aria-label="Cancel adding channel"
                  className="rounded-lg border border-[var(--border-subtle)] px-2 py-1.5 text-[var(--text-secondary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </aside>

        <section className="min-w-0" aria-labelledby="library-heading">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="library-heading" className="text-xl font-semibold text-[var(--text-primary)]">
                {viewTitle}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Videos from channels you chose · Source: YouTube
              </p>
            </div>
            <label className="relative block sm:w-72">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search your saved videos"
                aria-label="Search saved videos"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </label>
          </div>

          {error && <Notice tone="error" message={error} onDismiss={() => setError(null)} />}
          {notice && <Notice tone="info" message={notice} onDismiss={() => setNotice(null)} />}

          {loading ? (
            <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-[var(--text-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading your library…
            </div>
          ) : videos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)]/60 px-6 py-14 text-center">
              <Clapperboard className="mx-auto h-8 w-8 text-[var(--accent-sage)]" />
              <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                {channels.length ? "No videos match this view yet" : "Your library is ready for a channel"}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
                {channels.length
                  ? "Try another filter, turn off the Shorts heuristic, or refresh your chosen channels."
                  : "Find and confirm a YouTube channel on the left. Aspirant only loads videos from channels you choose."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {videos.map((video) => {
                const percent = getProgressPercent(video.positionSeconds, video.durationSeconds);
                return (
                  <Link
                    href={`/watch/${encodeURIComponent(video.id)}`}
                    key={video.id}
                    className="group block overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--accent-sage)]/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
                  >
                    <div className="relative aspect-video bg-[var(--bg-canvas)]">
                      {video.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={video.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center text-[var(--text-muted)]">
                          <Clapperboard className="h-8 w-8" />
                        </div>
                      )}
                      <span className="absolute right-2 bottom-2 rounded bg-black/85 px-1.5 py-0.5 font-mono text-xs text-white">
                        {formatDuration(video.durationSeconds)}
                      </span>
                    </div>
                    <div className="h-1 w-full bg-[var(--bg-canvas)]">
                      <div className="h-full bg-[var(--accent-amber)]" style={{ width: `${percent}%` }} />
                    </div>
                    <div className="p-3.5">
                      <h3 className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-[var(--text-primary)]">
                        {video.title}
                      </h3>
                      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                        <span className="truncate">{video.channelTitle}</span>
                        <time dateTime={video.publishedAt}>
                          {Number.isNaN(Date.parse(video.publishedAt))
                            ? "Date unavailable"
                            : new Date(video.publishedAt).toLocaleDateString()}
                        </time>
                      </div>
                      {percent > 0 && (
                        <p className="mt-1 text-[11px] text-[var(--accent-sage)]">
                          {video.completed ? "Completed" : `${percent}% watched`}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {selectedChannelId && channels.find((channel) => channel.id === selectedChannelId)?.nextPageToken && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => void loadOlder()}
                disabled={loadingOlder}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-sage)]/50 disabled:opacity-50"
              >
                {loadingOlder ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronDown className="h-4 w-4" />}
                Load older
              </button>
            </div>
          )}
        </section>
      </div>
      <p className="border-t border-[var(--border-subtle)] pt-4 text-center text-[11px] text-[var(--text-muted)]">
        Video metadata is provided by YouTube. The ≤ 3 minute Shorts filter is a duration heuristic, not an official YouTube Shorts label.
      </p>
    </div>
  );
}

function SidebarButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm ${
        active
          ? "bg-[var(--accent-amber)]/10 font-semibold text-[var(--accent-amber)]"
          : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
      }`}
    >
      {children}
    </button>
  );
}

function Notice({
  tone,
  message,
  onDismiss,
}: {
  tone: "error" | "info";
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`mb-4 flex items-start justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm ${
        tone === "error"
          ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
          : "border-[var(--accent-sage)]/30 bg-[var(--accent-sage)]/8 text-[var(--text-secondary)]"
      }`}
    >
      <span className="flex items-start gap-2">
        {tone === "error" && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
        {message}
      </span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss message">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
