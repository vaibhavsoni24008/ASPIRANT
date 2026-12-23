import Link from "next/link";
import { AspirantLogo } from "@/components/brand/AspirantLogo";
import { isMockMode } from "@/lib/env";

export function SiteHeader() {
  const mockMode = isMockMode();

  return (
    <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/85 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <AspirantLogo />
          {mockMode && (
            <span className="rounded-full border border-[var(--accent-sage)]/40 bg-[var(--accent-sage)]/10 px-2.5 py-0.5 text-xs font-medium text-[var(--accent-sage)]">
              Mock Mode
            </span>
          )}
        </div>

        <nav aria-label="Primary" className="flex items-center gap-5 text-sm">
          <Link
            href="/privacy"
            className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            Terms
          </Link>
          <Link
            href="/login"
            className="text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="rounded-lg bg-[var(--accent-amber)] px-4 py-2 font-semibold text-[#121720] transition-colors hover:bg-[var(--accent-amber-hover)]"
          >
            Get started
          </Link>
        </nav>
      </div>
    </header>
  );
}
