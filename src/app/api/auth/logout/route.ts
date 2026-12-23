import { NextResponse } from "next/server";
import { hasSupabaseConfig, isMockMode } from "@/lib/env";
import { clearMockSessionCookie } from "@/lib/security/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  if (isMockMode()) {
    await clearMockSessionCookie();
    return NextResponse.json({ ok: true });
  }

  if (hasSupabaseConfig()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }

  return NextResponse.json({ ok: true });
}
