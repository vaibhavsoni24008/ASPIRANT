import Link from "next/link";
import { ShieldCheck, ShieldOff, Settings } from "lucide-react";
import { isAiEnabled } from "@/lib/env";
import { getCurrentUserProfile } from "@/lib/security/auth";
import { MOCK_VIDEOS } from "@/lib/mock/seed";
import { formatDuration, getProgressPercent } from "@/lib/utils";

export default async function LibraryPage() {
  const profile = await getCurrentUserProfile();
  if (!profile) return null;

  const aiReady = isAiEnabled() && profile.isAdultConfirmed;
  const visibleVideos = MOCK_VIDEOS.filter((v) =>
    profile.hideShorts ? !v.isShortHeuristic : true,
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Welcome, {profile.displayName}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Exam: <strong className="text-[var(--text-primary)]">{profile.exam}</strong>{" "}
            · Notes:{" "}
            <strong className="text-[var(--text-primary)]">{profile.noteLanguage}</strong>{" "}
            · Channels:{" "}
            <strong className="text-[var(--text-primary)]">
              {profile.channels.length}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              aiReady
                ? "border-[var(--accent-sage)]/40 bg-[var(--accent-sage)]/10 text-[var(--accent-sage)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
            }`}
          >
            {aiReady ? (
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {aiReady
              ? "AI eligible (18+ confirmed)"
              : profile.isAdultConfirmed
                ? "18+ confirmed · AI_ENABLED=false"
                : "AI disabled (18+ not confirmed)"}
          </span>
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Manage preferences
          </Link>
        </div>
      </div>

      <section aria-labelledby="chosen-channels-heading">
        <h2
          id="chosen-channels-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
        >
          Your chosen channels
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {profile.channels.map((ch) => (
            <span
              key={ch}
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-secondary)]"
            >
              {ch}
            </span>
          ))}
        </div>
      </section>

      <section aria-labelledby="library-preview-heading">
        <div className="flex items-center justify-between">
          <h2
            id="library-preview-heading"
            className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]"
          >
            Sample library preview ({visibleVideos.length} videos)
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            Full YouTube sync, search &amp; Refresh arrive in Milestone 2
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
    </div>
  );
}
