"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, LogOut, Settings } from "lucide-react";
import { AspirantLogo } from "@/components/brand/AspirantLogo";

interface AppHeaderProps {
  displayName: string;
  mockMode: boolean;
}

export function AppHeader({ displayName, mockMode }: AppHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3.5">
        <div className="flex items-center gap-3">
          <AspirantLogo />
          {mockMode && (
            <span className="rounded-full border border-[var(--accent-sage)]/40 bg-[var(--accent-sage)]/10 px-2.5 py-0.5 text-xs font-medium text-[var(--accent-sage)]">
              Mock Mode
            </span>
          )}
        </div>

        <nav aria-label="Workspace" className="flex items-center gap-4 text-sm">
          <Link
            href="/library"
            className={
              pathname.startsWith("/library")
                ? "font-semibold text-[var(--accent-amber)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }
          >
            Library
          </Link>
          <Link
            href="/settings"
            className={`inline-flex items-center gap-1.5 ${
              pathname.startsWith("/settings")
                ? "font-semibold text-[var(--accent-amber)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            Settings
          </Link>
          <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
            {displayName}
          </span>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-50"
          >
            {loggingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Log out
          </button>
        </nav>
      </div>
    </header>
  );
}
