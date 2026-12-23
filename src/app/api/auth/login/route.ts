import { NextResponse } from "next/server";
import { hasSupabaseConfig, isMockMode } from "@/lib/env";
import { EmailPasswordSchema } from "@/lib/validation/auth";
import {
  RATE_LIMIT_PRESETS,
  checkRateLimit,
  getClientIp,
} from "@/lib/security/rate-limit";
import {
  getCurrentUserProfile,
  setMockSessionCookie,
  type UserProfile,
} from "@/lib/security/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`auth:login:${ip}`, RATE_LIMIT_PRESETS.auth);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute and try again." },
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

  // Mock Auth Mode: accepts any valid email + 8+ char password
  if (isMockMode()) {
    const isDemo = email === "demo@aspirant.local";
    const profile: UserProfile = {
      id: isDemo
        ? "mock-demo-student"
        : `mock-${Buffer.from(email).toString("base64url").slice(0, 12)}`,
      email,
      displayName: isDemo
        ? "Aarav (Demo)"
        : email.split("@")[0]?.replace(/[._-]+/g, " ").slice(0, 50) || "Student",
      exam: isDemo ? "JEE" : null,
      noteLanguage: "Hinglish",
      isAdultConfirmed: isDemo,
      onboardingCompleted: isDemo,
      themeMood: "warm_night",
      fontChoice: "sans",
      totalFocusMinutes: isDemo ? 145 : 0,
      hideShorts: true,
      channels: isDemo ? ["@physicsconceptslab", "@bioclarityindia"] : [],
    };
    await setMockSessionCookie(profile);
    return NextResponse.json({
      user: profile,
      redirectTo: profile.onboardingCompleted ? "/library" : "/onboarding",
    });
  }

  if (!hasSupabaseConfig()) {
    return NextResponse.json(
      { error: "Supabase is not configured. Check your environment variables." },
      { status: 503 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }

  const profile = await getCurrentUserProfile();
  return NextResponse.json({
    user: profile,
    redirectTo: profile?.onboardingCompleted ? "/library" : "/onboarding",
  });
}
