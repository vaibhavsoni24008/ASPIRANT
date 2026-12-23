import { NextResponse } from "next/server";
import { hasSupabaseConfig, isMockMode } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Handles Supabase email verification callbacks (and supports OAuth later).
 * Guards against open redirects by allowing only single-leading-slash relative paths.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") ?? "/library";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/library";

  if (isMockMode() || !hasSupabaseConfig()) {
    return NextResponse.redirect(`${origin}${safeNext}`);
  }

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=verification_failed`);
}
