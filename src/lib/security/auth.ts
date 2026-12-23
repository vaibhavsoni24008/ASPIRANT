import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { hasSupabaseConfig, isAiEnabled, isMockMode } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ExamType, NoteLanguage, ThemeMood } from "@/lib/mock/seed";
import {
  ExamSchema,
  FontChoiceSchema,
  NoteLanguageSchema,
  ThemeMoodSchema,
} from "@/lib/validation/auth";

import { AuthError, assertAdultForAi } from "@/lib/security/guards";

export { AuthError, assertAdultForAi };

export const MOCK_SESSION_COOKIE = "aspirant_mock_session";

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  exam: ExamType | null;
  noteLanguage: NoteLanguage;
  isAdultConfirmed: boolean;
  onboardingCompleted: boolean;
  themeMood: ThemeMood;
  fontChoice: "sans" | "serif" | "mono";
  totalFocusMinutes: number;
  hideShorts: boolean;
  channels: string[];
}

export const MockSessionSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  displayName: z.string().min(1).max(60),
  exam: ExamSchema.nullable(),
  noteLanguage: NoteLanguageSchema,
  isAdultConfirmed: z.boolean(),
  onboardingCompleted: z.boolean(),
  themeMood: ThemeMoodSchema,
  fontChoice: FontChoiceSchema,
  totalFocusMinutes: z.number().int().min(0),
  hideShorts: z.boolean(),
  channels: z.array(z.string()).max(5),
});

export function encodeMockSession(session: UserProfile): string {
  return Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
}

export function decodeMockSession(raw: string | undefined): UserProfile | null {
  if (!raw || !isMockMode()) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    const result = MockSessionSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export async function setMockSessionCookie(session: UserProfile) {
  if (!isMockMode()) {
    throw new Error("Mock session cookie cannot be set when MOCK_MODE is false.");
  }
  const cookieStore = await cookies();
  cookieStore.set(MOCK_SESSION_COOKIE, encodeMockSession(session), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearMockSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(MOCK_SESSION_COOKIE);
}

/**
 * Read the current authenticated user & profile, or null if logged out.
 * Uses supabase.auth.getUser() in real mode (never unverified getSession()).
 */
export async function getCurrentUserProfile(): Promise<UserProfile | null> {
  if (isMockMode()) {
    const cookieStore = await cookies();
    return decodeMockSession(cookieStore.get(MOCK_SESSION_COOKIE)?.value);
  }

  if (!hasSupabaseConfig()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id, display_name, exam, note_language, is_adult_confirmed, onboarding_completed, theme_mood, font_choice, total_focus_minutes, hide_shorts",
    )
    .eq("id", user.id)
    .single();

  if (!profile) {
    return {
      id: user.id,
      email: user.email ?? "",
      displayName: user.email?.split("@")[0] ?? "Aspirant Learner",
      exam: null,
      noteLanguage: "Hinglish",
      isAdultConfirmed: false,
      onboardingCompleted: false,
      themeMood: "warm_night",
      fontChoice: "sans",
      totalFocusMinutes: 0,
      hideShorts: true,
      channels: [],
    };
  }

  const { data: userChannels } = await supabase
    .from("user_channels")
    .select("channels(handle, title)")
    .eq("user_id", user.id);

  const channels = (userChannels ?? [])
    .map((row) => {
      const ch = row.channels as unknown as { handle: string | null; title: string } | null;
      return ch?.handle ?? ch?.title ?? null;
    })
    .filter((v): v is string => Boolean(v));

  return {
    id: profile.id,
    email: user.email ?? "",
    displayName: profile.display_name,
    exam: (profile.exam as ExamType | null) ?? null,
    noteLanguage: (profile.note_language as NoteLanguage) ?? "Hinglish",
    isAdultConfirmed: Boolean(profile.is_adult_confirmed),
    onboardingCompleted: Boolean(profile.onboarding_completed),
    themeMood: (profile.theme_mood as ThemeMood) ?? "warm_night",
    fontChoice: (profile.font_choice as "sans" | "serif" | "mono") ?? "sans",
    totalFocusMinutes: profile.total_focus_minutes ?? 0,
    hideShorts: profile.hide_shorts ?? true,
    channels,
  };
}

/**
 * Enforce authentication on any Server Action, Server Component, or Route Handler.
 */
export async function requireUser(): Promise<UserProfile> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    throw new AuthError(401, "Please log in to continue.");
  }
  return profile;
}

/**
 * Enforce authentication + AI_ENABLED kill switch + 18+ confirmation.
 */
export async function requireAdultForAi(): Promise<UserProfile> {
  const profile = await requireUser();
  assertAdultForAi({ profile, aiEnabled: isAiEnabled() });
  return profile;
}
