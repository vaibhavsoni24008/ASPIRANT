import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { ProfileUpdateSchema } from "@/lib/validation/auth";
import {
  AuthError,
  requireUser,
  setMockSessionCookie,
  type UserProfile,
} from "@/lib/security/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function PATCH(request: Request) {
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

  const parsed = ProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid settings update." },
      { status: 400 },
    );
  }

  if (isMockMode()) {
    const updated: UserProfile = {
      ...profile,
      ...(parsed.data.displayName !== undefined && {
        displayName: parsed.data.displayName,
      }),
      ...(parsed.data.exam !== undefined && { exam: parsed.data.exam }),
      ...(parsed.data.noteLanguage !== undefined && {
        noteLanguage: parsed.data.noteLanguage,
      }),
      ...(parsed.data.isAdultConfirmed !== undefined && {
        isAdultConfirmed: parsed.data.isAdultConfirmed,
      }),
      ...(parsed.data.themeMood !== undefined && {
        themeMood: parsed.data.themeMood,
      }),
      ...(parsed.data.fontChoice !== undefined && {
        fontChoice: parsed.data.fontChoice,
      }),
      ...(parsed.data.hideShorts !== undefined && {
        hideShorts: parsed.data.hideShorts,
      }),
    };
    await setMockSessionCookie(updated);
    return NextResponse.json({ profile: updated });
  }

  const supabase = await createSupabaseServerClient();
  const patch: Record<string, unknown> = {};
  if (parsed.data.displayName !== undefined) patch.display_name = parsed.data.displayName;
  if (parsed.data.exam !== undefined) patch.exam = parsed.data.exam;
  if (parsed.data.noteLanguage !== undefined) patch.note_language = parsed.data.noteLanguage;
  if (parsed.data.isAdultConfirmed !== undefined) {
    patch.is_adult_confirmed = parsed.data.isAdultConfirmed;
    patch.adult_confirmed_at = parsed.data.isAdultConfirmed
      ? new Date().toISOString()
      : null;
  }
  if (parsed.data.themeMood !== undefined) patch.theme_mood = parsed.data.themeMood;
  if (parsed.data.fontChoice !== undefined) patch.font_choice = parsed.data.fontChoice;
  if (parsed.data.hideShorts !== undefined) patch.hide_shorts = parsed.data.hideShorts;

  const { error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", profile.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    profile: { ...profile, ...parsed.data },
  });
}
