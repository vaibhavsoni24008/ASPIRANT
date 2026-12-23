import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const metadata: Metadata = {
  title: "Terms of Service — Aspirant",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 px-6 py-12"
      >
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Terms of Service
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Effective date: December 23, 2026 · V1 Prototype
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              1. YouTube Terms &amp; Playback Rules
            </h2>
            <p className="mt-2">
              By using Aspirant, you agree to be bound by the{" "}
              <a
                href="https://www.youtube.com/t/terms"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[var(--accent-amber)] underline underline-offset-4"
              >
                YouTube Terms of Service
              </a>{" "}
              and acknowledge the{" "}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[var(--accent-amber)] underline underline-offset-4"
              >
                Google Privacy Policy
              </a>
              . Aspirant does not download videos or audio, block ads, scrape
              transcripts, or place overlays on top of the YouTube player. When a
              lecture finishes, the player stays visible and practice quizzes
              appear beside it.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              2. AI Practice Disclaimer
            </h2>
            <p className="mt-2">
              AI-generated notes, summaries, doubt answers, and quiz questions
              are labeled <strong>&ldquo;AI practice&rdquo;</strong> and are never
              official or previous-year exam questions. AI can be wrong—always
              verify important concepts directly against the lecture timestamp.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              3. Eligibility (18+ Prototype)
            </h2>
            <p className="mt-2">
              This prototype&apos;s AI features are limited to invited users who
              confirm they are 18 years of age or older. A public launch aimed at
              school-age students requires separate provider and legal review.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              4. Free-Tier Availability
            </h2>
            <p className="mt-2">
              Aspirant V1 runs on free-tier infrastructure with no billing
              enabled. Daily YouTube and AI quotas may occasionally limit fresh
              fetches or new lecture note generation; cached data remains
              available.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              5. Focus Mode Limitation
            </h2>
            <p className="mt-2">
              Focus Mode uses standard browser fullscreen, visibility, and blur
              events to help you notice tab switches. It cannot lock your
              computer or block other applications.
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
