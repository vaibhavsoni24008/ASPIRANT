import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { OnboardingSchema } from "@/lib/validation/auth";
import {
  AuthError,
  requireUser,
  setMockSessionCookie,
  type UserProfile,
} from "@/lib/security/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let profile: UserProfile;
  try {
    profile = await requireUser();
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = OnboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid onboarding input." },
      { status: 400 },
    );
  }

  // Deduplicate channels while keeping order (max 5)
  const uniqueChannels = Array.from(
    new Set(parsed.data.channels.map((c) => c.trim())),
  ).slice(0, 5);

  if (isMockMode()) {
    const updated: UserProfile = {
      ...profile,
      displayName: parsed.data.displayName,
      exam: parsed.data.exam,
      noteLanguage: parsed.data.noteLanguage,
      isAdultConfirmed: parsed.data.isAdultConfirmed,
      onboardingCompleted: true,
      channels: uniqueChannels,
    };
    await setMockSessionCookie(updated);
    return NextResponse.json({ profile: updated, redirectTo: "/library" });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      exam: parsed.data.exam,
      note_language: parsed.data.noteLanguage,
      is_adult_confirmed: parsed.data.isAdultConfirmed,
      adult_confirmed_at: parsed.data.isAdultConfirmed
        ? new Date().toISOString()
        : null,
      onboarding_completed: true,
    })
    .eq("id", profile.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Note: full YouTube channel resolution & user_channels linking happens in Milestone 2.
  return NextResponse.json({
    profile: {
      ...profile,
      displayName: parsed.data.displayName,
      exam: parsed.data.exam,
      noteLanguage: parsed.data.noteLanguage,
      isAdultConfirmed: parsed.data.isAdultConfirmed,
      onboardingCompleted: true,
      channels: uniqueChannels,
    },
    redirectTo: "/library",
  });
}
