import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { YouTubeApiError } from "@/lib/youtube/client";
import {
  loadOlderChannelVideos,
  type CachedChannel,
} from "@/lib/youtube/cache";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await authenticateApiRequest(
    request,
    "channels",
    RATE_LIMIT_PRESETS.channels,
  );
  if (auth.response) return auth.response;
  const { id } = await context.params;

  if (isMockMode()) {
    return NextResponse.json({
      addedVideos: 0,
      hasMore: false,
      message: "There are no older sample videos to load.",
    });
  }

  const supabase = await createSupabaseServerClient();
  const { data: link, error } = await supabase
    .from("user_channels")
    .select("channels(id, youtube_channel_id, handle, title, thumbnail_url, uploads_playlist_id, next_page_token, playlists_json, last_checked_at, fetched_at)")
    .eq("user_id", auth.profile.id)
    .eq("channel_id", id)
    .maybeSingle();
  if (error || !link?.channels) {
    return NextResponse.json({ error: "Channel not found in your library." }, { status: 404 });
  }

  try {
    const result = await loadOlderChannelVideos(
      createSupabaseAdminClient(),
      link.channels as unknown as CachedChannel,
    );
    return NextResponse.json(result);
  } catch (error) {
    const quotaFallback = error instanceof YouTubeApiError && error.quotaExceeded;
    return NextResponse.json(
      {
        error: quotaFallback
          ? "YouTube quota is exhausted. Your current cached library is still available."
          : error instanceof Error
            ? error.message
            : "Could not load older videos.",
        quotaFallback,
      },
      { status: quotaFallback ? 429 : 502 },
    );
  }
}
