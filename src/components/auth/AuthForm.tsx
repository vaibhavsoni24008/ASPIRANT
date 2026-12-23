"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2, Sparkles } from "lucide-react";

interface AuthFormProps {
  mode: "login" | "signup";
  mockMode: boolean;
}

export function AuthForm({ mode, mockMode }: AuthFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const isLogin = mode === "login";

  async function submitCredentials(nextEmail: string, nextPassword: string) {
    setError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/signup";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });

      const data = (await res.json()) as {
        error?: string;
        needsEmailConfirmation?: boolean;
        redirectTo?: string | null;
      };

      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
        return;
      }

      if (data.needsEmailConfirmation) {
        setInfoMessage(
          "Account created! Check your email inbox and click the confirmation link to continue.",
        );
        return;
      }

      router.push(data.redirectTo ?? (isLogin ? "/library" : "/onboarding"));
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitCredentials(email, password);
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 shadow-2xl shadow-black/25">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {isLogin ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {isLogin
              ? "Log in with your email and password to return to your study room."
              : "Email + password login for V1. Google login will be added later."}
          </p>
        </div>
        {mockMode && (
          <span className="shrink-0 rounded-full border border-[var(--accent-sage)]/40 bg-[var(--accent-sage)]/10 px-2.5 py-0.5 text-xs font-medium text-[var(--accent-sage)]">
            Mock Auth
          </span>
        )}
      </div>

      {mockMode && (
        <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-3.5 text-xs text-[var(--text-secondary)]">
          <p className="font-medium text-[var(--text-primary)]">
            Mock Mode is active (no Supabase keys needed)
          </p>
          <p className="mt-1">
            Use any email address and any 8+ character password to test the full
            sign-up and onboarding flow locally.
          </p>
          {isLogin && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void submitCredentials("demo@aspirant.local", "demo1234")}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/40 bg-[var(--accent-amber)]/12 px-3 py-1.5 text-xs font-semibold text-[var(--accent-amber)] transition-colors hover:bg-[var(--accent-amber)]/20 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Continue as demo student (onboarded)
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="auth-email"
            className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
          >
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]"
          >
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {infoMessage && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-[var(--accent-sage)]/40 bg-[var(--accent-sage)]/10 p-3 text-xs text-[var(--accent-sage)]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{infoMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-amber)] px-4 py-2.5 text-sm font-semibold text-[#121720] transition-colors hover:bg-[var(--accent-amber-hover)] disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isLogin ? "Log in" : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
        {isLogin ? (
          <>
            New to Aspirant?{" "}
            <Link
              href="/signup"
              className="font-medium text-[var(--accent-amber)] hover:underline"
            >
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-[var(--accent-amber)] hover:underline"
            >
              Log in
            </Link>
          </>
        )}
      </p>

      {!isLogin && (
        <p className="mt-3 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
          By signing up, you agree to our{" "}
          <Link href="/terms" className="underline hover:text-[var(--text-primary)]">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline hover:text-[var(--text-primary)]">
            Privacy Policy
          </Link>
          .
        </p>
      )}
    </div>
  );
}
