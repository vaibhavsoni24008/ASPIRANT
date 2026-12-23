import { ShieldCheck, ShieldOff, Settings } from "lucide-react";
import Link from "next/link";
import { isAiEnabled } from "@/lib/env";
import { getCurrentUserProfile } from "@/lib/security/auth";
import { LibraryClient } from "@/components/library/LibraryClient";

export default async function LibraryPage() {
  const profile = await getCurrentUserProfile();
  if (!profile) return null;

  const aiReady = isAiEnabled() && profile.isAdultConfirmed;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-end gap-2">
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
      <LibraryClient
        userId={profile.id}
        displayName={profile.displayName}
        exam={profile.exam}
        noteLanguage={profile.noteLanguage}
        initialHideShorts={profile.hideShorts}
      />
    </div>
  );
}
