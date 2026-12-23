import Link from "next/link";
import { ArrowRight, BookOpen, Clock, RotateCcw, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { MOCK_LECTURE_PACK_PREVIEW } from "@/lib/mock/seed";
import { formatTimestamp } from "@/lib/utils";

const PILLARS = [
  {
    icon: BookOpen,
    title: "Chosen channels only",
    description:
      "Add up to 5 YouTube teachers you trust. No home feed, recommendations, comments, or Shorts tabs.",
  },
  {
    icon: Clock,
    title: "Calm timed study room",
    description:
      "25, 50, or 90-minute sessions with live clock, focus exit awareness, and thought parking for distractions.",
  },
  {
    icon: RotateCcw,
    title: "Mistake Notebook (+1 / +3 / +7d)",
    description:
      "When a lecture ends, the quiz opens beside the player. Every wrong answer links straight back to the exact timestamp.",
  },
];

export default function LandingPage() {
  const sample = MOCK_LECTURE_PACK_PREVIEW;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-6 py-16">
        <section className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-medium text-[var(--accent-amber)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Built for JEE, NEET &amp; GATE · Free-tier V1 prototype (18+ testers)
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
              Study only the teachers you choose.
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[var(--text-secondary)]">
              A wrong answer takes you back to the exact moment of the lecture
              where it was taught.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/get-started"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-amber)] px-6 py-3 text-base font-semibold text-[#121720] transition-colors hover:bg-[var(--accent-amber-hover)]"
              >
                Get started
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/privacy"
                className="rounded-xl border border-[var(--border-subtle)] px-5 py-3 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Privacy &amp; terms
              </Link>
            </div>

            <p className="mt-5 text-xs text-[var(--text-muted)]">
              Videos play through the official YouTube embedded player. No video
              downloads, no overlays, no algorithmic feed.
            </p>
          </div>

          <aside
            aria-label="Sample study room preview"
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl shadow-black/30 lg:col-span-5"
          >
            <div className="mb-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span className="font-medium text-[var(--text-secondary)]">
                Sample Quiz Beside Player
              </span>
              <span className="rounded-full bg-[var(--accent-amber)]/15 px-2.5 py-0.5 font-medium text-[var(--accent-amber)]">
                {sample.sampleQuiz.label}
              </span>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4">
              <p className="text-sm font-medium leading-snug text-[var(--text-primary)]">
                {sample.sampleQuiz.prompt}
              </p>

              <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
                {sample.sampleQuiz.options.map((opt) => (
                  <li
                    key={opt}
                    className={`rounded-lg border px-3 py-2 ${
                      opt === sample.sampleQuiz.correctAnswer
                        ? "border-[var(--accent-sage)]/60 bg-[var(--accent-sage)]/10 text-[var(--accent-sage)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50"
                    }`}
                  >
                    {opt}
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs">
                <span className="text-[var(--text-muted)]">
                  Concept: {sample.sampleQuiz.concept}
                </span>
                <span className="shrink-0 font-mono font-medium text-[var(--accent-amber)]">
                  Jump {formatTimestamp(sample.sampleQuiz.startSeconds)}
                </span>
              </div>
            </div>

            <p className="mt-3 text-xs text-[var(--text-muted)]">
              AI can be wrong. Always verify with the lecture timestamp.
            </p>
          </aside>
        </section>

        <section className="mt-20 grid gap-6 md:grid-cols-3" aria-label="Core features">
          {PILLARS.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 p-6"
            >
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-amber)]/12 text-[var(--accent-amber)]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {description}
              </p>
            </article>
          ))}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
