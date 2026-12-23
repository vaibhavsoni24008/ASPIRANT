import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  fetchUploadItems,
  fetchYouTubeChannel,
  fetchYouTubePlaylists,
  fetchYouTubeVideos,
  type YouTubeChannel,
  type YouTubePlaylist,
  type YouTubeVideo,
} from "@/lib/youtube/client";
import { parseChannelInput } from "@/lib/youtube/parse";
import {
  getIncrementalVideoIds,
  isChannelRefreshDue,
  isYoutubeDataFresh,
} from "@/lib/youtube/sync";

export interface CachedChannel {
  id: string;
  youtube_channel_id: string;
  handle: string | null;
  title: string;
  thumbnail_url: string | null;
  uploads_playlist_id: string;
  next_page_token: string | null;
  playlists_json: YouTubePlaylist[];
  last_checked_at: string | null;
  fetched_at: string;
}

function toVideoRow(video: YouTubeVideo, channelId: string) {
  return {
    ...video,
    channel_id: channelId,
    youtube_video_id: video.youtubeVideoId,
    description_snippet: video.descriptionSnippet,
    thumbnail_url: video.thumbnailUrl,
    published_at: video.publishedAt,
    duration_seconds: video.durationSeconds,
    is_embeddable: video.isEmbeddable,
    privacy_status: video.privacyStatus,
    playlist_ids: video.playlistIds,
    fetched_at: new Date().toISOString(),
  };
}

async function saveVideoBatch(
  admin: SupabaseClient,
  channelId: string,
  videos: YouTubeVideo[],
) {
  if (videos.length === 0) return;
  const rows = videos.map((video) => {
    const row = toVideoRow(video, channelId);
    return {
      youtube_video_id: row.youtube_video_id,
      channel_id: row.channel_id,
      title: row.title,
      description_snippet: row.description_snippet,
      thumbnail_url: row.thumbnail_url,
      published_at: row.published_at,
      duration_seconds: row.duration_seconds,
      is_embeddable: row.is_embeddable,
      privacy_status: row.privacy_status,
      playlist_ids: row.playlist_ids,
      fetched_at: row.fetched_at,
    };
  });
  const { error } = await admin
    .from("videos")
    .upsert(rows, { onConflict: "youtube_video_id" });
  if (error) throw new Error(`Could not cache YouTube videos: ${error.message}`);
}

async function refreshExpiredVideos(
  admin: SupabaseClient,
  channel: CachedChannel,
) {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  while (true) {
    const { data: staleRows, error } = await admin
      .from("videos")
      .select("youtube_video_id, playlist_ids")
      .eq("channel_id", channel.id)
      .lt("fetched_at", cutoff)
      .order("fetched_at", { ascending: true })
      .limit(50);
    if (error) throw new Error(`Could not check stale YouTube videos: ${error.message}`);
    if (!staleRows?.length) return;

    const oldPlaylistIds = new Map<string, string[]>(
      staleRows.map((row) => [
        row.youtube_video_id as string,
        (row.playlist_ids as string[] | null) ?? [],
      ]),
    );
    const ids = Array.from(oldPlaylistIds.keys());
    const fetched = await fetchYouTubeVideos(ids);
    const freshVideos = fetched.map((video) => ({
      ...video,
      playlistIds: oldPlaylistIds.get(video.youtubeVideoId) ?? [],
    }));
    await saveVideoBatch(admin, channel.id, freshVideos);

    const returnedIds = new Set(freshVideos.map((video) => video.youtubeVideoId));
    const unavailableIds = ids.filter((id) => !returnedIds.has(id));
    if (unavailableIds.length > 0) {
      const { error: deleteError } = await admin
        .from("videos")
        .delete()
        .eq("channel_id", channel.id)
        .in("youtube_video_id", unavailableIds);
      if (deleteError) {
        throw new Error(`Could not remove unavailable YouTube videos: ${deleteError.message}`);
      }
    }
  }
}

async function refreshChannelMetadata(
  admin: SupabaseClient,
  channel: CachedChannel,
): Promise<CachedChannel> {
  if (isYoutubeDataFresh(channel.fetched_at)) return channel;

  const fresh = await fetchYouTubeChannel({
    kind: "id",
    value: channel.youtube_channel_id,
  });
  return saveChannelMetadata(admin, fresh, channel.id);
}

export async function saveChannelMetadata(
  admin: SupabaseClient,
  channel: YouTubeChannel,
  existingId?: string,
): Promise<CachedChannel> {
  const { data, error } = await admin
    .from("channels")
    .upsert(
      {
        ...(existingId ? { id: existingId } : {}),
        youtube_channel_id: channel.youtubeChannelId,
        handle: channel.handle,
        title: channel.title,
        thumbnail_url: channel.thumbnailUrl,
        uploads_playlist_id: channel.uploadsPlaylistId,
        fetched_at: new Date().toISOString(),
      },
      { onConflict: "youtube_channel_id" },
    )
    .select(
      "id, youtube_channel_id, handle, title, thumbnail_url, uploads_playlist_id, next_page_token, playlists_json, last_checked_at, fetched_at",
    )
    .single();
  if (error || !data) {
    throw new Error(`Could not cache YouTube channel: ${error?.message ?? "No row returned."}`);
  }
  return data as CachedChannel;
}

export async function resolveYouTubeChannel(input: string): Promise<YouTubeChannel> {
  return fetchYouTubeChannel(parseChannelInput(input));
}

export async function refreshChannelCache(
  admin: SupabaseClient,
  initialChannel: CachedChannel,
  options: { force?: boolean } = {},
): Promise<{ channel: CachedChannel; addedVideos: number; skipped: boolean }> {
  let channel = await refreshChannelMetadata(admin, initialChannel);

  await refreshExpiredVideos(admin, channel);
  if (!options.force && !isChannelRefreshDue(channel.last_checked_at)) {
    return { channel, addedVideos: 0, skipped: true };
  }

  const [playlistResult, uploadResult] = await Promise.all([
    fetchYouTubePlaylists(channel.youtube_channel_id),
    fetchUploadItems(channel.uploads_playlist_id),
  ]);
  const chapterPlaylists = playlistResult.playlists.slice(0, 10);
  const playlistPages = await Promise.all(
    chapterPlaylists.map(async (playlist) => ({
      playlistId: playlist.id,
      videoIds: (await fetchUploadItems(playlist.id)).videoIds,
    })),
  );
  const playlistMemberships = new Map<string, Set<string>>();
  for (const page of playlistPages) {
    for (const videoId of page.videoIds) {
      const membership = playlistMemberships.get(videoId) ?? new Set<string>();
      membership.add(page.playlistId);
      playlistMemberships.set(videoId, membership);
    }
  }
  const allIds = Array.from(new Set([
    ...uploadResult.videoIds,
    ...playlistMemberships.keys(),
  ]));
  let knownRows: Array<{
    youtube_video_id: string;
    fetched_at: string;
    playlist_ids: string[] | null;
  }> = [];
  if (allIds.length > 0) {
    const { data, error } = await admin
      .from("videos")
      .select("youtube_video_id, fetched_at, playlist_ids")
      .eq("channel_id", channel.id)
      .in("youtube_video_id", allIds);
    if (error) {
      throw new Error(`Could not check cached YouTube videos: ${error.message}`);
    }
    knownRows = data ?? [];
  }

  const knownFetchedAt = new Map<string, string>(
    (knownRows ?? []).map((row) => [
      row.youtube_video_id as string,
      row.fetched_at as string,
    ]),
  );
  const newIds = getIncrementalVideoIds(
    uploadResult.videoIds.map((videoId) => ({ videoId })),
    knownFetchedAt,
  );
  const staleOrUncachedPlaylistIds = Array.from(playlistMemberships.keys()).filter(
    (videoId) => !isYoutubeDataFresh(knownFetchedAt.get(videoId)),
  );
  const fetchedIds = Array.from(new Set([...newIds, ...staleOrUncachedPlaylistIds]));
  const fetchedVideos: YouTubeVideo[] = [];
  for (let offset = 0; offset < fetchedIds.length; offset += 50) {
    const batch = fetchedIds.slice(offset, offset + 50);
    const videos = await fetchYouTubeVideos(batch, [channel.uploads_playlist_id]);
    fetchedVideos.push(
      ...videos.map((video) => ({
        ...video,
        playlistIds: Array.from(
          playlistMemberships.get(video.youtubeVideoId) ?? [],
        ).concat(
          uploadResult.videoIds.includes(video.youtubeVideoId)
            ? [channel.uploads_playlist_id]
            : [],
        ),
      })),
    );
  }
  const cachedPlaylists = new Map<string, string[]>(
    (knownRows ?? []).map((row) => [
      row.youtube_video_id as string,
      (row.playlist_ids as string[] | null) ?? [],
    ]),
  );
  for (const [videoId, membership] of playlistMemberships) {
    if (fetchedIds.includes(videoId)) continue;
    const existing = new Set(cachedPlaylists.get(videoId) ?? []);
    for (const playlistId of membership) existing.add(playlistId);
    const { error: playlistUpdateError } = await admin
      .from("videos")
      .update({ playlist_ids: Array.from(existing) })
      .eq("channel_id", channel.id)
      .eq("youtube_video_id", videoId);
    if (playlistUpdateError) {
      throw new Error(`Could not cache playlist membership: ${playlistUpdateError.message}`);
    }
  }
  await saveVideoBatch(admin, channel.id, fetchedVideos);

  const now = new Date().toISOString();
  const { data: updatedChannel, error: updateError } = await admin
    .from("channels")
    .update({
      next_page_token: uploadResult.nextPageToken,
      playlists_json: chapterPlaylists,
      last_checked_at: now,
      fetched_at: now,
    })
    .eq("id", channel.id)
    .select(
      "id, youtube_channel_id, handle, title, thumbnail_url, uploads_playlist_id, next_page_token, playlists_json, last_checked_at, fetched_at",
    )
    .single();
  if (updateError || !updatedChannel) {
    throw new Error(`Could not update channel refresh time: ${updateError?.message ?? "No row returned."}`);
  }
  channel = updatedChannel as CachedChannel;

  return { channel, addedVideos: fetchedVideos.length, skipped: false };
}

export async function loadOlderChannelVideos(
  admin: SupabaseClient,
  channel: CachedChannel,
): Promise<{ addedVideos: number; hasMore: boolean }> {
  if (!channel.next_page_token) return { addedVideos: 0, hasMore: false };

  const page = await fetchUploadItems(
    channel.uploads_playlist_id,
    channel.next_page_token,
  );
  let existingRows: Array<{
    youtube_video_id: string;
    playlist_ids: string[] | null;
  }> = [];
  if (page.videoIds.length > 0) {
    const { data, error } = await admin
      .from("videos")
      .select("youtube_video_id, playlist_ids")
      .eq("channel_id", channel.id)
      .in("youtube_video_id", page.videoIds);
    if (error) throw new Error(`Could not preserve playlist membership: ${error.message}`);
    existingRows = data ?? [];
  }
  const existingMemberships = new Map<string, string[]>(
    (existingRows ?? []).map((row) => [
      row.youtube_video_id as string,
      (row.playlist_ids as string[] | null) ?? [],
    ]),
  );
  const videos = (await fetchYouTubeVideos(
    page.videoIds,
    [channel.uploads_playlist_id],
  )).map((video) => ({
    ...video,
    playlistIds: Array.from(new Set([
      ...(existingMemberships.get(video.youtubeVideoId) ?? []),
      channel.uploads_playlist_id,
    ])),
  }));
  await saveVideoBatch(admin, channel.id, videos);

  const { error } = await admin
    .from("channels")
    .update({
      next_page_token: page.nextPageToken,
      last_checked_at: new Date().toISOString(),
    })
    .eq("id", channel.id);
  if (error) throw new Error(`Could not save older-page cursor: ${error.message}`);

  return { addedVideos: videos.length, hasMore: Boolean(page.nextPageToken) };
}
