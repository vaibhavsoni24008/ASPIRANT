"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, Loader2, Plus, X } from "lucide-react";
import {
  MOCK_CHANNELS,
  type ExamType,
  type NoteLanguage,
} from "@/lib/mock/seed";

interface OnboardingFormProps {
  initialDisplayName: string;
  mockMode: boolean;
}

const EXAMS: Array<{ value: ExamType; label: string; hint: string }> = [
  { value: "JEE", label: "JEE", hint: "MCQ + numerical practice" },
  { value: "NEET", label: "NEET", hint: "Single-correct MCQ practice" },
  { value: "GATE", label: "GATE", hint: "MCQ + MSQ + numerical practice" },
];

const LANGUAGES: NoteLanguage[] = ["Hinglish", "English", "Hindi"];

export function OnboardingForm({
  initialDisplayName,
  mockMode,
}: OnboardingFormProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [exam, setExam] = useState<ExamType>("JEE");
  const [noteLanguage, setNoteLanguage] = useState<NoteLanguage>("Hinglish");
  const [isAdultConfirmed, setIsAdultConfirmed] = useState(false);
  const [channelInput, setChannelInput] = useState("");
  const [channels, setChannels] = useState<string[]>(
    mockMode ? ["@physicsconceptslab"] : [],
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addChannel(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    if (channels.includes(trimmed)) {
      setChannelInput("");
      return;
    }
    if (channels.length >= 5) {
      setError("You can add up to 5 YouTube channels.");
      return;
    }
    setError(null);
    setChannels((prev) => [...prev, trimmed]);
    setChannelInput("");
  }

  function removeChannel(target: string) {
    setChannels((prev) => prev.filter((item) => item !== target));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (channels.length === 0) {
      setError("Add at least 1 YouTube channel before continuing.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          exam,
          noteLanguage,
          isAdultConfirmed,
          channels,
        }),
      });
      const data = (await res.json()) as { error?: string; redirectTo?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save onboarding details.");
        return;
      }
      router.push(data.redirectTo ?? "/library");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 shadow-2xl shadow-black/25"
    >
      <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
        Set up your study room
      </h1>
      <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
        Takes about 30 seconds. You can change all of these later in Settings.
      </p>

      <div className="mt-6 space-y-6">
        {/* Display Name */}
        <div>
          <label
            htmlFor="onboard-name"
            className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
          >
            Display name
          </label>
          <input
            id="onboard-name"
            type="text"
            required
            minLength={2}
            maxLength={50}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Aarav"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
          />
        </div>

        {/* Target Exam */}
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-[var(--text-primary)]">
            Target exam
          </legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {EXAMS.map((item) => {
              const selected = exam === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setExam(item.value)}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/12"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 hover:border-[var(--text-muted)]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {item.label}
                    </span>
                    {selected && (
                      <Check
                        className="h-4 w-4 text-[var(--accent-amber)]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {item.hint}
                  </p>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Note Language */}
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-[var(--text-primary)]">
            Note language
          </legend>
          <div className="flex flex-wrap gap-2.5">
            {LANGUAGES.map((lang) => {
              const selected = noteLanguage === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setNoteLanguage(lang)}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                    selected
                      ? "border-[var(--accent-amber)] bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Channels (1 to 5) */}
        <div>
          <label
            htmlFor="onboard-channel"
            className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
          >
            Choose 1 to 5 YouTube channels ({channels.length}/5)
          </label>
          <div className="flex gap-2">
            <input
              id="onboard-channel"
              type="text"
              value={channelInput}
              onChange={(e) => setChannelInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addChannel(channelInput);
                }
              }}
              placeholder="@handle or https://www.youtube.com/@handle"
              className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <button
              type="button"
              onClick={() => addChannel(channelInput)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-amber)]/50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </button>
          </div>

          {mockMode && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[var(--text-muted)]">Sample channels:</span>
              {MOCK_CHANNELS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => addChannel(ch.handle)}
                  className="rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--accent-sage)]/50 hover:text-[var(--accent-sage)]"
                >
                  + {ch.title} ({ch.exam})
                </button>
              ))}
            </div>
          )}

          {channels.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {channels.map((ch) => (
                <li
                  key={ch}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-amber)]/40 bg-[var(--accent-amber)]/10 px-3 py-1 text-xs font-medium text-[var(--accent-amber)]"
                >
                  <span>{ch}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${ch}`}
                    onClick={() => removeChannel(ch)}
                    className="rounded-full p-0.5 hover:bg-black/20"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 18+ Confirmation */}
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4">
          <input
            type="checkbox"
            checked={isAdultConfirmed}
            onChange={(e) => setIsAdultConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#e9b86b]"
          />
          <span className="text-xs leading-relaxed text-[var(--text-secondary)]">
            <strong className="block text-sm text-[var(--text-primary)]">
              I confirm I am 18 years of age or older
            </strong>
            Required before enabling AI study features in this prototype (per
            Gemini API terms). You can leave this unchecked and still browse
            your library without AI features.
          </span>
        </label>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-amber)] px-5 py-3 text-sm font-semibold text-[#121720] transition-colors hover:bg-[var(--accent-amber-hover)] disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Save &amp; open my library
        </button>
      </div>
    </form>
  );
}
