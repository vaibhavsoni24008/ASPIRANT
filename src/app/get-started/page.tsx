import Link from "next/link";
import { ArrowLeft, Database, Layers, PlayCircle } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { isMockMode } from "@/lib/env";
import {
  MOCK_CHANNELS,
  MOCK_MISTAKES,
  MOCK_VIDEOS,
} from "@/lib/mock/seed";
import { formatDuration, getProgressPercent } from "@/lib/utils";

export default function GetStartedPage() {
  const mockMode = isMockMode();
  const visibleVideos = MOCK_VIDEOS.filter((v) => !v.isShortHeuristic);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Milestone 0 Preview — Sample Library Data
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              Project setup, docs, and local mock mode are ready. Email-only sign
              up, onboarding, and the Supabase database schema arrive in{" "}
              <strong className="text-[var(--text-primary)]">Milestone 1</strong>.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
            <Database className="h-4 w-4 text-[var(--accent-sage)]" aria-hidden="true" />
            <span>
              MOCK_MODE: <strong className="text-[var(--text-primary)]">{String(mockMode)}</strong>
            </span>
          </div>
        </div>

        <section className="mt-8" aria-labelledby="channels-heading">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[var(--accent-amber)]" aria-hidden="true" />
            <h2
              id="channels-heading"
              className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]"
            >
              Sample Chosen Channels ({MOCK_CHANNELS.length})
            </h2>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {MOCK_CHANNELS.map((channel) => (
              <div
                key={channel.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text-primary)]">
                    {channel.title}
                  </span>
                  <span className="rounded-full bg-[var(--accent-amber)]/15 px-2 py-0.5 text-xs font-medium text-[var(--accent-amber)]">
                    {channel.exam}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {channel.handle} · {channel.subject}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10" aria-labelledby="videos-heading">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PlayCircle className="h-4 w-4 text-[var(--accent-amber)]" aria-hidden="true" />
              <h2
                id="videos-heading"
                className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)]"
              >
                Sample Lectures ({visibleVideos.length}, Shorts &le; 3 min hidden)
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Local SVG thumbnails · Source credit: YouTube
            </span>
          </div>

          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {visibleVideos.map((video) => {
              const pct = getProgressPercent(
                video.watchedSeconds,
                video.durationSeconds,
              );
              return (
                <article
                  key={video.id}
                  className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                >
                  <div className="relative aspect-video bg-[var(--bg-canvas)]">
                    {/* Local SVG asset in public/mock/ */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute right-2 bottom-2 rounded bg-black/80 px-1.5 py-0.5 font-mono text-xs text-white">
                      {formatDuration(video.durationSeconds)}
                    </span>
                  </div>
                  <div className="h-1 w-full bg-[var(--bg-canvas)]">
                    <div
                      className="h-full bg-[var(--accent-amber)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="p-3.5">
                    <h3 className="line-clamp-2 text-sm font-medium text-[var(--text-primary)]">
                      {video.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                      {video.channelTitle} · {pct}% watched
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section
          className="mt-10 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
          aria-labelledby="mistakes-preview-heading"
        >
          <h2
            id="mistakes-preview-heading"
            className="text-base font-semibold text-[var(--text-primary)]"
          >
            Sample Mistake Notebook Queue ({MOCK_MISTAKES.length})
          </h2>
          <ul className="mt-4 divide-y divide-[var(--border-subtle)]">
            {MOCK_MISTAKES.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {item.concept}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {item.videoTitle}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)]">
                    {item.nextReviewLabel}
                  </span>
                  <span className="font-mono text-[var(--accent-amber)]">
                    {formatDuration(item.startSeconds)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
