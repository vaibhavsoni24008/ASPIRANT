import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  ChannelInputSchema,
  EmailPasswordSchema,
  OnboardingSchema,
  ProfileUpdateSchema,
} from "@/lib/validation/auth";
import {
  checkRateLimit,
  resetRateLimitsForTests,
} from "@/lib/security/rate-limit";
import { AuthError, assertAdultForAi } from "@/lib/security/guards";

describe("Milestone 1 auth & onboarding validation", () => {
  it("accepts valid email + password and rejects short passwords", () => {
    expect(
      EmailPasswordSchema.safeParse({
        email: "student@example.com",
        password: "strongpassword",
      }).success,
    ).toBe(true);

    expect(
      EmailPasswordSchema.safeParse({
        email: "not-an-email",
        password: "strongpassword",
      }).success,
    ).toBe(false);

    expect(
      EmailPasswordSchema.safeParse({
        email: "student@example.com",
        password: "short",
      }).success,
    ).toBe(false);
  });

  it("validates YouTube channel URLs and @handles, rejects arbitrary links", () => {
    expect(ChannelInputSchema.safeParse("@physicsconceptslab").success).toBe(true);
    expect(
      ChannelInputSchema.safeParse("https://www.youtube.com/@physicsconceptslab")
        .success,
    ).toBe(true);
    expect(
      ChannelInputSchema.safeParse(
        "https://www.youtube.com/channel/UC1234567890123456789012",
      ).success,
    ).toBe(true);
    expect(
      ChannelInputSchema.safeParse("https://www.youtube.com/watch?v=abc123")
        .success,
    ).toBe(false);
    expect(
      ChannelInputSchema.safeParse("https://evil.example/@handle").success,
    ).toBe(false);
  });

  it("requires 1 to 5 channels during onboarding", () => {
    const base = {
      displayName: "Aarav",
      exam: "JEE",
      isAdultConfirmed: true,
      noteLanguage: "Hinglish",
    };

    expect(OnboardingSchema.safeParse({ ...base, channels: [] }).success).toBe(
      false,
    );
    expect(
      OnboardingSchema.safeParse({ ...base, channels: ["@chan1"] }).success,
    ).toBe(true);
    expect(
      OnboardingSchema.safeParse({
        ...base,
        channels: ["@ch1", "@ch2", "@ch3", "@ch4", "@ch5", "@ch6"],
      }).success,
    ).toBe(false);
  });

  it("allows partial profile updates", () => {
    expect(ProfileUpdateSchema.safeParse({ hideShorts: false }).success).toBe(
      true,
    );
    expect(
      ProfileUpdateSchema.safeParse({ exam: "GATE", noteLanguage: "English" })
        .success,
    ).toBe(true);
    expect(
      ProfileUpdateSchema.safeParse({ exam: "INVALID_EXAM" }).success,
    ).toBe(false);
  });
});

describe("Milestone 1 rate limiter", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
  });

  it("allows requests up to the limit and blocks excess until window expires", () => {
    const cfg = { maxRequests: 2, windowMs: 1_000 };
    expect(checkRateLimit("user:1", cfg, 0).allowed).toBe(true);
    expect(checkRateLimit("user:1", cfg, 100).allowed).toBe(true);
    expect(checkRateLimit("user:1", cfg, 200).allowed).toBe(false);
    // Different key stays independent
    expect(checkRateLimit("user:2", cfg, 200).allowed).toBe(true);
    // After window passes, key resets
    expect(checkRateLimit("user:1", cfg, 1_100).allowed).toBe(true);
  });
});

describe("Milestone 1 AI adult & kill-switch guard", () => {
  it("rejects unauthenticated users with 401", () => {
    expect(() =>
      assertAdultForAi({ profile: null, aiEnabled: true }),
    ).toThrowError(AuthError);
    try {
      assertAdultForAi({ profile: null, aiEnabled: true });
    } catch (err) {
      expect((err as AuthError).status).toBe(401);
    }
  });

  it("rejects requests when AI_ENABLED is false with 503", () => {
    try {
      assertAdultForAi({ profile: { isAdultConfirmed: true }, aiEnabled: false });
      expect.unreachable();
    } catch (err) {
      expect((err as AuthError).status).toBe(503);
    }
  });

  it("rejects users who have not confirmed 18+ with 403", () => {
    try {
      assertAdultForAi({ profile: { isAdultConfirmed: false }, aiEnabled: true });
      expect.unreachable();
    } catch (err) {
      expect((err as AuthError).status).toBe(403);
    }
  });

  it("allows confirmed 18+ user when AI_ENABLED is true", () => {
    expect(() =>
      assertAdultForAi({ profile: { isAdultConfirmed: true }, aiEnabled: true }),
    ).not.toThrow();
  });
});

describe("Milestone 1 SQL migration RLS checklist", () => {
  const EXPECTED_TABLES = [
    "channels",
    "videos",
    "lecture_packs",
    "profiles",
    "user_channels",
    "watch_progress",
    "study_sessions",
    "ai_jobs",
    "quiz_attempts",
    "mistakes",
    "doubts",
    "parked_thoughts",
    "reports",
  ];

  const sql = readFileSync(
    path.resolve(process.cwd(), "supabase/migrations/0001_initial_schema.sql"),
    "utf8",
  );

  it("creates all 13 core tables and enables RLS on every single one", () => {
    for (const table of EXPECTED_TABLES) {
      expect(sql).toContain(`create table if not exists public.${table}`);
      expect(sql).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it("uses auth.uid() policies and includes max-5 channel trigger + cascade deletes", () => {
    expect(sql).toContain("(select auth.uid())");
    expect(sql).toContain("enforce_max_5_user_channels");
    expect(sql).toContain("on delete cascade");
    expect(sql).toContain("on_auth_user_created");
  });
});
