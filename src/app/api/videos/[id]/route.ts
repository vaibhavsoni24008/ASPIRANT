import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { MOCK_CHANNELS, MOCK_VIDEOS } from "@/lib/mock/seed";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOwnedVideo } from "@/lib/watch/access";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const auth = await authenticateApiRequest(
    request,
    "videos",
    RATE_LIMIT_PRESETS.general,
  );
  if (auth.response) return auth.response;

  const { id } = await context.params;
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

    return NextResponse.json({
      video: {
        id: video.id,
        youtubeVideoId: video.youtubeVideoId,
        title: video.title,
        channelId: video.channelId,
        channelTitle: video.channelTitle,
        durationSeconds: video.durationSeconds,
        positionSeconds: 0,
        completed: false,
        watchLater: video.watchLater,
      },
    });
  }

  const supabase = await createSupabaseServerClient();
  try {
    const video = await getOwnedVideo(supabase, auth.profile.id, id);
    if (!video) {
      return NextResponse.json({ error: "Video not found in your library." }, { status: 404 });
    }
    const { data: progress, error } = await supabase
      .from("watch_progress")
      .select("position_seconds, completed, watch_later")
      .eq("user_id", auth.profile.id)
      .eq("video_id", video.id)
      .maybeSingle();
    if (error) {
      return NextResponse.json({ error: "Could not load your playback progress." }, { status: 500 });
    }

    const channel = Array.isArray(video.channels) ? video.channels[0] : video.channels;
    return NextResponse.json({
      video: {
        id: video.id,
        youtubeVideoId: video.youtube_video_id,
        title: video.title,
        channelId: video.channel_id,
        channelTitle: channel?.title ?? "YouTube channel",
        durationSeconds: video.duration_seconds,
        positionSeconds: progress?.position_seconds ?? 0,
        completed: progress?.completed ?? false,
        watchLater: progress?.watch_later ?? false,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not load the video." },
      { status: 500 },
    );
  }
}
