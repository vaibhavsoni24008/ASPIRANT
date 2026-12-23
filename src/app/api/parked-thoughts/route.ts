import { NextResponse } from "next/server";
import { z } from "zod";
import { isMockMode } from "@/lib/env";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const ThoughtSchema = z.object({
  content: z.string().trim().min(1).max(1000),
});

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(
    request,
    "videos",
    RATE_LIMIT_PRESETS.general,
  );
  if (auth.response) return auth.response;
  if (isMockMode()) return NextResponse.json({ thoughts: [] });

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("parked_thoughts")
    .select("id, content, created_at")
    .eq("user_id", auth.profile.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    return NextResponse.json({ error: "Could not load parked thoughts." }, { status: 500 });
  }
  return NextResponse.json({
    thoughts: (data ?? []).map((thought) => ({
      id: thought.id,
      content: thought.content,
      createdAt: thought.created_at,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(
    request,
    "videos",
    RATE_LIMIT_PRESETS.general,
  );
  if (auth.response) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = ThoughtSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a thought to park." },
      { status: 400 },
    );
  }
  if (isMockMode()) {
    return NextResponse.json({
      thought: {
        id: crypto.randomUUID(),
        content: parsed.data.content,
        createdAt: new Date().toISOString(),
      },
    });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("parked_thoughts")
    .insert({ user_id: auth.profile.id, content: parsed.data.content })
    .select("id, content, created_at")
    .single();
  if (error || !data) {
    return NextResponse.json({ error: "Could not save your parked thought." }, { status: 500 });
  }
  return NextResponse.json({
    thought: { id: data.id, content: data.content, createdAt: data.created_at },
  });
}
