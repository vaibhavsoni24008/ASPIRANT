import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MOCK_CHANNELS } from "@/lib/mock/seed";
import { YouTubeApiError } from "@/lib/youtube/client";
import {
  refreshChannelCache,
  type CachedChannel,
} from "@/lib/youtube/cache";
import { isManualRefreshAllowed } from "@/lib/youtube/sync";
import { z } from "zod";

const RefreshSchema = z.object({
  channelId: z.string().trim().min(1).optional(),
});

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(
    request,
    "channels",
    RATE_LIMIT_PRESETS.channels,
  );
  if (auth.response) return auth.response;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = RefreshSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid channel selection." }, { status: 400 });
  }

  if (isMockMode()) {
    const now = new Date().toISOString();
    return NextResponse.json({
      refreshed: MOCK_CHANNELS.filter((channel) =>
        auth.profile.channels.some((input) => input.toLowerCase() === channel.handle.toLowerCase()),
      ).length,
      addedVideos: 0,
      message: "Sample library is up to date.",
      checkedAt: now,
    });
  }

  const supabase = await createSupabaseServerClient();
  let linksQuery = supabase
    .from("user_channels")
    .select("channel_id, channels(id, youtube_channel_id, handle, title, thumbnail_url, uploads_playlist_id, next_page_token, playlists_json, last_checked_at, fetched_at)")
    .eq("user_id", auth.profile.id);
  if (parsed.data.channelId) {
    linksQuery = linksQuery.eq("channel_id", parsed.data.channelId);
  }
  const { data: links, error: linksError } = await linksQuery;
  if (linksError) {
    return NextResponse.json({ error: "Could not load your channels." }, { status: 500 });
  }
  if (parsed.data.channelId && !links?.length) {
    return NextResponse.json({ error: "That channel is not in your library." }, { status: 404 });
  }

  const channels = (links ?? [])
    .map((link) => link.channels as unknown as CachedChannel | null)
    .filter((channel): channel is CachedChannel => Boolean(channel));

  try {
    const admin = createSupabaseAdminClient();
    let refreshed = 0;
    let addedVideos = 0;
    let quotaFallback = false;
    for (const channel of channels) {
      if (!isManualRefreshAllowed(channel.last_checked_at)) {
        return NextResponse.json(
          { error: "Please wait one minute between manual refreshes for a channel." },
          { status: 429 },
        );
      }
      try {
        const result = await refreshChannelCache(admin, channel, { force: true });
        refreshed += 1;
        addedVideos += result.addedVideos;
      } catch (error) {
        if (error instanceof YouTubeApiError && error.quotaExceeded) {
          quotaFallback = true;
          break;
        }
        throw error;
      }
    }

    return NextResponse.json({
      refreshed,
      addedVideos,
      quotaFallback,
      message: quotaFallback
        ? "YouTube quota is exhausted right now. Showing your cached videos."
        : "Your library is up to date.",
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not refresh channels." },
      { status: 502 },
    );
  }
}
