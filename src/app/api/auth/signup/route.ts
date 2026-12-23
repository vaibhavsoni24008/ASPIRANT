import { NextResponse } from "next/server";
import { hasSupabaseConfig, isMockMode } from "@/lib/env";
import { EmailPasswordSchema } from "@/lib/validation/auth";
import {
  RATE_LIMIT_PRESETS,
  checkRateLimit,
  getClientIp,
} from "@/lib/security/rate-limit";
import { setMockSessionCookie, type UserProfile } from "@/lib/security/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`auth:signup:${ip}`, RATE_LIMIT_PRESETS.auth);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many sign-up attempts. Please wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = EmailPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid email or password." },
      { status: 400 },
    );
  }

  const { email, password } = parsed.data;

  // Mock Auth Mode (no external keys or database needed)
  if (isMockMode()) {
    const defaultName = email.split("@")[0]?.replace(/[._-]+/g, " ") || "Student";
    const profile: UserProfile = {
      id: `mock-${Buffer.from(email).toString("base64url").slice(0, 12)}`,
      email,
      displayName: defaultName.slice(0, 50),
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
    await setMockSessionCookie(profile);
    return NextResponse.json({
      user: profile,
      needsEmailConfirmation: false,
      redirectTo: "/onboarding",
    });
  }

  if (!hasSupabaseConfig()) {
    return NextResponse.json(
      { error: "Supabase is not configured. Check your environment variables." },
      { status: 503 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const origin = new URL(request.url).origin;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/onboarding`,
    },
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const needsEmailConfirmation = !data.session;
  return NextResponse.json({
    user: data.user ? { id: data.user.id, email: data.user.email } : null,
    needsEmailConfirmation,
    redirectTo: needsEmailConfirmation ? null : "/onboarding",
  });
}
