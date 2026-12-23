import { NextResponse } from "next/server";
import { z } from "zod";
import { isMockMode } from "@/lib/env";
import { MOCK_CHANNELS, MOCK_VIDEOS } from "@/lib/mock/seed";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOwnedVideo } from "@/lib/watch/access";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const ProgressSchema = z.object({
  positionSeconds: z.number().int().min(0),
  completed: z.boolean().optional().default(false),
});

export async function PUT(request: Request, context: RouteContext) {
  const auth = await authenticateApiRequest(
    request,
    "videos",
    RATE_LIMIT_PRESETS.general,
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = ProgressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid playback progress." },
      { status: 400 },
    );
  }

  if (isMockMode()) {
    const video = MOCK_VIDEOS.find((item) => item.id === id);
    if (
      !video ||
      !auth.profile.channels.some((input) =>
        MOCK_CHANNELS.some(
          (channel) =>
            channel.id === video.channelId &&
            (input.toLowerCase() === channel.handle.toLowerCase() ||
              input.toLowerCase() === channel.title.toLowerCase()),
        ),
      )
    ) {
      return NextResponse.json({ error: "Video not found in your library." }, { status: 404 });
    }
    if (parsed.data.positionSeconds > video.durationSeconds) {
      return NextResponse.json({ error: "Playback position is beyond the video duration." }, { status: 400 });
    }
    return NextResponse.json({ saved: true });
  }

  const supabase = await createSupabaseServerClient();
  try {
    const video = await getOwnedVideo(supabase, auth.profile.id, id);
    if (!video) {
      return NextResponse.json({ error: "Video not found in your library." }, { status: 404 });
    }
    if (parsed.data.positionSeconds > video.duration_seconds) {
      return NextResponse.json({ error: "Playback position is beyond the video duration." }, { status: 400 });
    }
    const { error } = await supabase.from("watch_progress").upsert(
      {
        user_id: auth.profile.id,
        video_id: video.id,
        position_seconds: parsed.data.positionSeconds,
        completed: parsed.data.completed,
        last_watched_at: new Date().toISOString(),
      },
      { onConflict: "user_id,video_id" },
    );
    if (error) {
      return NextResponse.json({ error: "Could not save your playback progress." }, { status: 500 });
    }
    return NextResponse.json({ saved: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save progress." },
      { status: 500 },
    );
  }
}
