import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import {
  AuthError,
  clearMockSessionCookie,
  requireUser,
  type UserProfile,
} from "@/lib/security/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Full account and personal data deletion.
 * Deleting the Supabase auth.users row cascades deletion across every user-owned table.
 * Shared public caches (channels, videos, lecture_packs) contain zero personal data.
 */
export async function DELETE() {
  let profile: UserProfile;
  try {
    profile = await requireUser();
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (isMockMode()) {
    await clearMockSessionCookie();
    return NextResponse.json({
      deleted: true,
      message: "Mock account and session data cleared.",
    });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.auth.admin.deleteUser(profile.id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();

  return NextResponse.json({
    deleted: true,
    message: "Your account and personal data have been permanently deleted.",
  });
}
