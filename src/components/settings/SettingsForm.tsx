"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import type { UserProfile } from "@/lib/security/auth";
import type { ExamType, NoteLanguage, ThemeMood } from "@/lib/mock/seed";

interface SettingsFormProps {
  initialProfile: UserProfile;
  aiEnabledServer: boolean;
}

const MOODS: Array<{ value: ThemeMood; label: string }> = [
  { value: "warm_night", label: "Warm Night" },
  { value: "midnight_rain", label: "Midnight Rain" },
  { value: "soft_morning", label: "Soft Morning" },
];

export function SettingsForm({
  initialProfile,
  aiEnabledServer,
}: SettingsFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [exam, setExam] = useState<ExamType>(initialProfile.exam ?? "JEE");
  const [noteLanguage, setNoteLanguage] = useState<NoteLanguage>(
    initialProfile.noteLanguage,
  );
  const [themeMood, setThemeMood] = useState<ThemeMood>(initialProfile.themeMood);
  const [hideShorts, setHideShorts] = useState(initialProfile.hideShorts);
  const [isAdultConfirmed, setIsAdultConfirmed] = useState(
    initialProfile.isAdultConfirmed,
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          exam,
          noteLanguage,
          themeMood,
          hideShorts,
          isAdultConfirmed,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save settings.");
        return;
      }
      setStatus("Settings saved.");
      router.refresh();
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not delete account.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while deleting account.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6"
      >
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Profile &amp; Study Preferences
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Signed in as <span className="text-[var(--text-secondary)]">{initialProfile.email}</span>
        </p>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="set-name"
              className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
            >
              Display name
            </label>
            <input
              id="set-name"
              type="text"
              required
              minLength={2}
              maxLength={50}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="set-exam"
              className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
            >
              Target exam
            </label>
            <select
              id="set-exam"
              value={exam}
              onChange={(e) => setExam(e.target.value as ExamType)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="JEE">JEE</option>
              <option value="NEET">NEET</option>
              <option value="GATE">GATE</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="set-language"
              className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
            >
              Note language
            </label>
            <select
              id="set-language"
              value={noteLanguage}
              onChange={(e) => setNoteLanguage(e.target.value as NoteLanguage)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value="Hinglish">Hinglish</option>
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="set-mood"
              className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
            >
              Desk mood (full themes in Milestone 7)
            </label>
            <select
              id="set-mood"
              value={themeMood}
              onChange={(e) => setThemeMood(e.target.value as ThemeMood)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            >
              {MOODS.map((mood) => (
                <option key={mood.value} value={mood.value}>
                  {mood.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <label className="flex cursor-pointer items-center gap-3 text-sm text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={hideShorts}
              onChange={(e) => setHideShorts(e.target.checked)}
              className="h-4 w-4 accent-[#e9b86b]"
            />
            Hide videos 3 minutes or shorter (Shorts heuristic)
          </label>

          <label className="flex cursor-pointer items-start gap-3 text-sm text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={isAdultConfirmed}
              onChange={(e) => setIsAdultConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#e9b86b]"
            />
            <span>
              I confirm I am 18 years of age or older (required for AI features).{" "}
              <span className="text-xs text-[var(--text-muted)]">
                Server flag AI_ENABLED is currently{" "}
                <strong>{String(aiEnabledServer)}</strong>.
              </span>
            </span>
          </label>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {status && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--accent-sage)]/40 bg-[var(--accent-sage)]/10 p-3 text-xs text-[var(--accent-sage)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{status}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-amber)] px-5 py-2.5 text-sm font-semibold text-[#121720] transition-colors hover:bg-[var(--accent-amber-hover)] disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Save preferences
        </button>
      </form>

      {/* Danger Zone */}
      <section className="rounded-2xl border border-rose-500/35 bg-rose-500/5 p-6">
        <h2 className="text-lg font-semibold text-rose-200">
          Delete account &amp; data
        </h2>
        <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
          Permanently removes your profile, chosen channels, watch progress,
          study sessions, quiz attempts, mistake notebook, doubts, and parked
          thoughts. Shared public caches contain no personal data.
        </p>

        {!confirmDeleteOpen ? (
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-500/50 px-4 py-2 text-sm font-medium text-rose-200 transition-colors hover:bg-rose-500/15"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete my account
          </button>
        ) : (
          <div className="mt-4 rounded-xl border border-rose-500/50 bg-[var(--bg-canvas)]/80 p-4">
            <p className="text-sm font-medium text-rose-200">
              Are you sure? This action cannot be undone.
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteAccount()}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
              >
                {deleting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                Yes, permanently delete
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
