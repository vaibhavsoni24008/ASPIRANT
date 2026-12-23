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

const WatchLaterSchema = z.object({ watchLater: z.boolean() });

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
  const parsed = WatchLaterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose whether to save this video for later." }, { status: 400 });
  }

  if (isMockMode()) {
    const video = MOCK_VIDEOS.find((item) => item.id === id);
    const isChosen = video && auth.profile.channels.some((input) =>
      MOCK_CHANNELS.some(
        (channel) =>
          channel.id === video.channelId &&
          (input.toLowerCase() === channel.handle.toLowerCase() ||
            input.toLowerCase() === channel.title.toLowerCase()),
      ),
    );
    if (!isChosen) {
      return NextResponse.json({ error: "Video not found in your library." }, { status: 404 });
    }
    return NextResponse.json({ saved: true, watchLater: parsed.data.watchLater });
  }

  const supabase = await createSupabaseServerClient();
  try {
    const video = await getOwnedVideo(supabase, auth.profile.id, id);
    if (!video) {
      return NextResponse.json({ error: "Video not found in your library." }, { status: 404 });
    }
    const { error } = await supabase.from("watch_progress").upsert(
      {
        user_id: auth.profile.id,
        video_id: video.id,
        watch_later: parsed.data.watchLater,
        last_watched_at: new Date().toISOString(),
      },
      { onConflict: "user_id,video_id" },
    );
    if (error) {
      return NextResponse.json({ error: "Could not update Watch Later." }, { status: 500 });
    }
    return NextResponse.json({ saved: true, watchLater: parsed.data.watchLater });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not update Watch Later." },
      { status: 500 },
    );
  }
}
