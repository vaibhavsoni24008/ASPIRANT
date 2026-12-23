import "server-only";
import { getServerEnv } from "@/lib/env";
import type { ParsedChannelInput } from "@/lib/youtube/parse";
import { parseIso8601Duration } from "@/lib/youtube/parse";

export class YouTubeApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly quotaExceeded: boolean,
  ) {
    super(message);
    this.name = "YouTubeApiError";
  }
}

export interface YouTubeChannel {
  youtubeChannelId: string;
  handle: string | null;
  title: string;
  thumbnailUrl: string | null;
  uploadsPlaylistId: string;
}

export interface YouTubePlaylist {
  id: string;
  title: string;
  thumbnailUrl: string | null;
}

export interface YouTubeVideo {
  youtubeVideoId: string;
  title: string;
  descriptionSnippet: string | null;
  thumbnailUrl: string | null;
  publishedAt: string;
  durationSeconds: number;
  isEmbeddable: boolean;
  privacyStatus: string;
  playlistIds: string[];
}

interface YouTubeResponse<T> {
  items?: T[];
  nextPageToken?: string;
}

interface ChannelItem {
  id: string;
  snippet?: {
    title?: string;
    customUrl?: string;
    thumbnails?: Record<string, { url?: string }>;
  };
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
}

interface PlaylistItem {
  snippet?: {
    resourceId?: { videoId?: string };
  };
}

interface PlaylistResource {
  id: string;
  snippet?: {
    title?: string;
    thumbnails?: Record<string, { url?: string }>;
  };
}

interface VideoResource {
  id: string;
  snippet?: {
    title?: string;
    description?: string;
    publishedAt?: string;
    thumbnails?: Record<string, { url?: string }>;
  };
  contentDetails?: { duration?: string };
  status?: { embeddable?: boolean; privacyStatus?: string };
}

function chooseThumbnail(
  thumbnails?: Record<string, { url?: string }>,
): string | null {
  return (
    thumbnails?.high?.url ??
    thumbnails?.medium?.url ??
    thumbnails?.default?.url ??
    null
  );
}

async function youtubeRequest<T>(
  resource: string,
  parameters: Record<string, string>,
): Promise<YouTubeResponse<T>> {
  const { YOUTUBE_API_KEY } = getServerEnv();
  if (!YOUTUBE_API_KEY) {
    throw new Error("YOUTUBE_API_KEY is missing. Add it to the server environment.");
  }

  const url = new URL(`https://www.googleapis.com/youtube/v3/${resource}`);
  for (const [key, value] of Object.entries(parameters)) {
    url.searchParams.set(key, value);
  }
  url.searchParams.set("key", YOUTUBE_API_KEY);

  const response = await fetch(url, { cache: "no-store" });
  let payload: YouTubeResponse<T> & {
    error?: {
      message?: string;
      errors?: Array<{ reason?: string }>;
    };
  };
  try {
    payload = await response.json();
  } catch {
    throw new YouTubeApiError(
      "YouTube returned an unreadable response.",
      response.status,
      false,
    );
  }

  if (!response.ok) {
    const reason = payload.error?.errors?.[0]?.reason ?? "";
    const message = payload.error?.message ?? "YouTube request failed.";
    const quotaExceeded =
      reason === "quotaExceeded" ||
      reason === "dailyLimitExceeded" ||
      /quota/i.test(message);
    throw new YouTubeApiError(message, response.status, quotaExceeded);
  }

  return payload;
}

export async function fetchYouTubeChannel(
  input: ParsedChannelInput,
): Promise<YouTubeChannel> {
  const parameters: Record<string, string> = {
    part: "snippet,contentDetails",
  };
  if (input.kind === "handle") parameters.forHandle = input.value;
  else parameters.id = input.value;

  const payload = await youtubeRequest<ChannelItem>("channels", parameters);
  const channel = payload.items?.[0];
  const uploadsPlaylistId = channel?.contentDetails?.relatedPlaylists?.uploads;
  if (!channel?.id || !channel.snippet?.title || !uploadsPlaylistId) {
    throw new Error("No public YouTube channel was found for that input.");
  }

  const rawHandle = channel.snippet.customUrl ?? null;
  const handle = rawHandle
    ? rawHandle.startsWith("@")
      ? rawHandle
      : `@${rawHandle}`
    : null;

  return {
    youtubeChannelId: channel.id,
    handle,
    title: channel.snippet.title,
    thumbnailUrl: chooseThumbnail(channel.snippet.thumbnails),
    uploadsPlaylistId,
  };
}

export async function fetchYouTubePlaylists(
  channelId: string,
): Promise<{ playlists: YouTubePlaylist[]; nextPageToken: string | null }> {
  const payload = await youtubeRequest<PlaylistResource>("playlists", {
    part: "snippet",
    channelId,
    maxResults: "50",
  });
  const playlists = (payload.items ?? []).map((item) => ({
    id: item.id,
    title: item.snippet?.title ?? "Untitled playlist",
    thumbnailUrl: chooseThumbnail(item.snippet?.thumbnails),
  }));
  return { playlists, nextPageToken: payload.nextPageToken ?? null };
}

export async function fetchUploadItems(
  uploadsPlaylistId: string,
  pageToken?: string | null,
): Promise<{ videoIds: string[]; nextPageToken: string | null }> {
  const parameters: Record<string, string> = {
    part: "snippet,contentDetails",
    playlistId: uploadsPlaylistId,
    maxResults: "50",
  };
  if (pageToken) parameters.pageToken = pageToken;

  const payload = await youtubeRequest<PlaylistItem>("playlistItems", parameters);
  const videoIds = (payload.items ?? [])
    .map((item) => item.snippet?.resourceId?.videoId)
    .filter((id): id is string => Boolean(id));
  return { videoIds, nextPageToken: payload.nextPageToken ?? null };
}

export async function fetchYouTubeVideos(
  videoIds: string[],
  playlistIds: string[] = [],
): Promise<YouTubeVideo[]> {
  if (videoIds.length === 0) return [];
  const payload = await youtubeRequest<VideoResource>("videos", {
    part: "snippet,contentDetails,status",
    id: videoIds.join(","),
    maxResults: "50",
  });

  return (payload.items ?? [])
    .filter(
      (item) =>
        item.status?.privacyStatus === "public" &&
        item.status.embeddable === true &&
        Boolean(item.snippet?.title) &&
        Boolean(item.snippet?.publishedAt) &&
        Boolean(item.contentDetails?.duration),
    )
    .map((item) => ({
      youtubeVideoId: item.id,
      title: item.snippet!.title!,
      descriptionSnippet: item.snippet?.description?.slice(0, 500) ?? null,
      thumbnailUrl: chooseThumbnail(item.snippet?.thumbnails),
      publishedAt: item.snippet!.publishedAt!,
      durationSeconds: parseIso8601Duration(item.contentDetails!.duration!),
      isEmbeddable: true,
      privacyStatus: "public",
      playlistIds: [...new Set(playlistIds)],
    }));
}
