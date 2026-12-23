import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const metadata: Metadata = {
  title: "Privacy Policy — Aspirant",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main
        id="main-content"
        className="mx-auto w-full max-w-3xl flex-1 px-6 py-12"
      >
        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Effective date: December 23, 2026 · V1 Prototype
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              1. YouTube &amp; Google Services
            </h2>
            <p className="mt-2">
              Aspirant uses YouTube API Services to display metadata for the
              channels you choose and embeds videos using the official YouTube
              IFrame Player. By using Aspirant, you also agree to the{" "}
              <a
                href="https://www.youtube.com/t/terms"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[var(--accent-amber)] underline underline-offset-4"
              >
                YouTube Terms of Service
              </a>
              . Google&apos;s privacy practices are described in the{" "}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-[var(--accent-amber)] underline underline-offset-4"
              >
                Google Privacy Policy
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              2. Data We Collect (Minimal by Design)
            </h2>
            <p className="mt-2">
              We store only the information needed for your study workflow: email
              account ID (email + password login only in V1), display name, exam
              choice (JEE, NEET, or GATE), preferred note language, 18+
              confirmation status, chosen channels, playback timestamps, study
              session stats, quiz attempts, mistake notebook items, doubts, and
              parked thoughts.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              3. 30-Day YouTube Metadata Refresh Rule
            </h2>
            <p className="mt-2">
              Cached public YouTube channel and video metadata older than 30 days
              is refreshed from the YouTube Data API or removed.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              4. Age Restriction (18+ Prototype)
            </h2>
            <p className="mt-2">
              AI-powered features in this V1 prototype are strictly for invited
              adult testers aged 18 or older, in accordance with Gemini API terms.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
              5. Account &amp; Data Deletion
            </h2>
            <p className="mt-2">
              You can permanently delete your account and all personal study data
              from Settings once authentication is enabled in Milestone 1. Shared
              public caches contain no personal information.
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
