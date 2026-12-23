import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { MOCK_CHANNELS, MOCK_VIDEOS } from "@/lib/mock/seed";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { YouTubeApiError } from "@/lib/youtube/client";
import {
  refreshChannelCache,
  type CachedChannel,
} from "@/lib/youtube/cache";
import { isWithinYoutubeRetention } from "@/lib/youtube/sync";

function responseFilters(request: Request) {
  const url = new URL(request.url);
  return {
    query: (url.searchParams.get("q") ?? "").trim().toLocaleLowerCase(),
    channelId: url.searchParams.get("channelId"),
    view: url.searchParams.get("view") ?? "all",
    playlistId: url.searchParams.get("playlistId"),
  };
}

function filterVideos<T extends {
  title: string;
  channelTitle: string;
  channelId: string;
  positionSeconds: number;
  completed: boolean;
  watchLater: boolean;
  playlistIds: string[];
}>(
  videos: T[],
  filters: ReturnType<typeof responseFilters>,
  hideShorts: boolean,
  durationOf: (video: T) => number,
): T[] {
  return videos.filter((video) => {
    if (filters.channelId && filters.channelId !== video.channelId) return false;
    if (
      filters.query &&
      !`${video.title} ${video.channelTitle}`.toLocaleLowerCase().includes(filters.query)
    ) return false;
    if (hideShorts && durationOf(video) <= 180) return false;
    if (filters.view === "continue" && (video.positionSeconds <= 0 || video.completed)) return false;
    if (filters.view === "watch-later" && !video.watchLater) return false;
    if (filters.view === "playlist" && filters.playlistId &&
        !video.playlistIds.includes(filters.playlistId)) return false;
    return true;
  });
}

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(
    request,
    "videos",
    RATE_LIMIT_PRESETS.general,
  );
  if (auth.response) return auth.response;
  const filters = responseFilters(request);

  if (isMockMode()) {
    const channels = MOCK_CHANNELS.filter((channel) =>
      auth.profile.channels.some((input) => {
        const normalized = input.toLowerCase().replace(/^@/, "");
        return normalized === channel.handle.toLowerCase().replace(/^@/, "") ||
          normalized === channel.title.toLowerCase();
      }),
    );
    const ids = new Set(channels.map((channel) => channel.id));
    const videos = MOCK_VIDEOS
      .filter((video) => ids.has(video.channelId))
      .map((video) => ({
        id: video.id,
        youtubeVideoId: video.youtubeVideoId,
        title: video.title,
        channelId: video.channelId,
        channelTitle: video.channelTitle,
        thumbnailUrl: video.thumbnailUrl,
        publishedAt: video.publishedAt,
        durationSeconds: video.durationSeconds,
        positionSeconds: 0,
        completed: false,
        watchLater: video.watchLater,
        isShortHeuristic: video.isShortHeuristic,
        playlistIds: [video.playlistTitle],
      }));
    const continueVideo = videos.find(
      (video) => video.positionSeconds > 0 && !video.completed,
    ) ?? null;
    return NextResponse.json({
      videos: filterVideos(videos, filters, auth.profile.hideShorts, (video) => video.durationSeconds),
      quotaFallback: false,
      continueVideo,
    });
  }

  const supabase = await createSupabaseServerClient();
  const { data: links, error: linksError } = await supabase
    .from("user_channels")
    .select("channel_id")
    .eq("user_id", auth.profile.id);
  if (linksError) {
    return NextResponse.json({ error: "Could not load your chosen channels." }, { status: 500 });
  }
  const channelIds = (links ?? []).map((link) => link.channel_id);
  if (channelIds.length === 0) {
    return NextResponse.json({ videos: [], quotaFallback: false, channels: [] });
  }
  if (filters.channelId && !channelIds.includes(filters.channelId)) {
    return NextResponse.json({ videos: [], quotaFallback: false, channels: [] });
  }
  const selectedVideoChannelIds = filters.channelId
    ? [filters.channelId]
    : channelIds;

  let quotaFallback = false;
  const refreshedChannels: CachedChannel[] = [];
  try {
    const admin = createSupabaseAdminClient();
    const { data: cachedChannels, error: channelsError } = await admin
      .from("channels")
      .select("id, youtube_channel_id, handle, title, thumbnail_url, uploads_playlist_id, next_page_token, playlists_json, last_checked_at, fetched_at")
      .in("id", channelIds);
    if (channelsError) {
      throw new Error(`Could not read the shared channel cache: ${channelsError.message}`);
    }
    const channelRows = (cachedChannels ?? []) as CachedChannel[];
    refreshedChannels.push(...channelRows);
    for (const rawChannel of channelRows) {
      try {
        const result = await refreshChannelCache(admin, rawChannel);
        const index = refreshedChannels.findIndex(
          (channel) => channel.id === result.channel.id,
        );
        if (index >= 0) refreshedChannels[index] = result.channel;
      } catch (error) {
        if (error instanceof YouTubeApiError && error.quotaExceeded) {
          quotaFallback = true;
          break;
        }
        throw error;
      }
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not refresh your library." },
      { status: 502 },
    );
  }

  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const query = supabase
    .from("videos")
    .select(
      "id, youtube_video_id, channel_id, title, thumbnail_url, published_at, duration_seconds, is_short_heuristic, playlist_ids, fetched_at, channels!inner(title), watch_progress(position_seconds, completed, watch_later)",
    )
    .in("channel_id", selectedVideoChannelIds)
    .eq("is_embeddable", true)
    .eq("privacy_status", "public")
    .gte("fetched_at", cutoff)
    .order("published_at", { ascending: false });
  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Could not load cached videos." }, { status: 500 });
  }

  const videos = (data ?? []).map((row) => {
    const progress = Array.isArray(row.watch_progress)
      ? row.watch_progress[0]
      : row.watch_progress;
    const channel = Array.isArray(row.channels) ? row.channels[0] : row.channels;
    return {
      id: row.id,
      youtubeVideoId: row.youtube_video_id,
      title: row.title,
      channelId: row.channel_id,
      channelTitle: channel?.title ?? "YouTube channel",
      thumbnailUrl: row.thumbnail_url,
      publishedAt: row.published_at,
      durationSeconds: row.duration_seconds,
      positionSeconds: progress?.position_seconds ?? 0,
      completed: progress?.completed ?? false,
      watchLater: progress?.watch_later ?? false,
      isShortHeuristic: row.is_short_heuristic,
      playlistIds: row.playlist_ids ?? [],
      fetchedAt: row.fetched_at,
    };
  });

  const retained = videos.filter((video) => isWithinYoutubeRetention(video.fetchedAt));
  const continueVideo = retained.find(
    (video) => video.positionSeconds > 0 && !video.completed,
  ) ?? null;
  return NextResponse.json({
    videos: filterVideos(retained, filters, auth.profile.hideShorts, (video) => video.durationSeconds),
    quotaFallback,
    continueVideo,
    channels: refreshedChannels.map((channel) => ({
      id: channel.id,
      youtubeChannelId: channel.youtube_channel_id,
      handle: channel.handle,
      title: channel.title,
      thumbnailUrl: channel.thumbnail_url,
      playlists: channel.playlists_json ?? [],
      nextPageToken: channel.next_page_token,
    })),
  });
}
