import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { MOCK_CHANNELS } from "@/lib/mock/seed";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { setMockSessionCookie } from "@/lib/security/auth";
import {
  refreshChannelCache,
  resolveYouTubeChannel,
  saveChannelMetadata,
} from "@/lib/youtube/cache";
import { parseChannelInput } from "@/lib/youtube/parse";
import { YouTubeApiError } from "@/lib/youtube/client";
import { z } from "zod";

const SaveChannelSchema = z.object({ input: z.string().trim().min(2).max(200) });

function findMockChannel(input: string) {
  const parsed = parseChannelInput(input);
  return MOCK_CHANNELS.find((channel) =>
    parsed.kind === "id"
      ? channel.youtubeChannelId === parsed.value
      : channel.handle.replace(/^@/, "").toLowerCase() === parsed.value.toLowerCase(),
  );
}

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(
    request,
    "channels",
    RATE_LIMIT_PRESETS.general,
  );
  if (auth.response) return auth.response;

  if (isMockMode()) {
    const channels = auth.profile.channels
      .map((input) => {
        try {
          return findMockChannel(input);
        } catch {
          return undefined;
        }
      })
      .filter((channel): channel is NonNullable<typeof channel> => Boolean(channel))
      .map((channel) => ({
        id: channel.id,
        youtubeChannelId: channel.youtubeChannelId,
        handle: channel.handle,
        title: channel.title,
        thumbnailUrl: channel.avatarUrl,
        playlists: [],
        nextPageToken: null,
      }));
    return NextResponse.json({ channels });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("user_channels")
    .select(
      "id, channel_id, channels(id, youtube_channel_id, handle, title, thumbnail_url, playlists_json, next_page_token)",
    )
    .eq("user_id", auth.profile.id)
    .order("created_at", { ascending: true });
  if (error) {
    return NextResponse.json({ error: "Could not load your channels." }, { status: 500 });
  }

  const channels = (data ?? [])
    .map((row) => row.channels as unknown as {
      id: string;
      youtube_channel_id: string;
      handle: string | null;
      title: string;
      thumbnail_url: string | null;
      playlists_json: unknown;
      next_page_token: string | null;
    } | null)
    .filter((channel): channel is NonNullable<typeof channel> => Boolean(channel))
    .map((channel) => ({
      id: channel.id,
      youtubeChannelId: channel.youtube_channel_id,
      handle: channel.handle,
      title: channel.title,
      thumbnailUrl: channel.thumbnail_url,
      playlists: Array.isArray(channel.playlists_json) ? channel.playlists_json : [],
      nextPageToken: channel.next_page_token,
    }));

  return NextResponse.json({ channels });
}

export async function POST(request: Request) {
  const auth = await authenticateApiRequest(
    request,
    "channels",
    RATE_LIMIT_PRESETS.channels,
  );
  if (auth.response) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const parsed = SaveChannelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a channel input." },
      { status: 400 },
    );
  }

  if (isMockMode()) {
    let channel: ReturnType<typeof findMockChannel>;
    try {
      channel = findMockChannel(parsed.data.input);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Invalid channel input." },
        { status: 400 },
      );
    }
    if (!channel) {
      return NextResponse.json(
        { error: "Choose one of the sample channels while Mock Mode is on." },
        { status: 404 },
      );
    }
    const existing = auth.profile.channels.some((input) => {
      try {
        return findMockChannel(input)?.id === channel?.id;
      } catch {
        return false;
      }
    });
    if (existing) {
      return NextResponse.json({ error: "That channel is already in your library." }, { status: 409 });
    }
    if (auth.profile.channels.length >= 5) {
      return NextResponse.json({ error: "You can choose up to 5 channels." }, { status: 400 });
    }
    await setMockSessionCookie({
      ...auth.profile,
      channels: [...auth.profile.channels, channel.handle],
    });
    return NextResponse.json({ channel, message: "Sample channel added." });
  }

  const supabase = await createSupabaseServerClient();
  const { data: currentChannels, error: countError } = await supabase
    .from("user_channels")
    .select("channel_id")
    .eq("user_id", auth.profile.id);
  if (countError) {
    return NextResponse.json({ error: "Could not check your channel limit." }, { status: 500 });
  }
  if ((currentChannels?.length ?? 0) >= 5) {
    return NextResponse.json({ error: "You can choose up to 5 channels." }, { status: 400 });
  }

  try {
    const resolved = await resolveYouTubeChannel(parsed.data.input);
    const admin = createSupabaseAdminClient();
    const channel = await saveChannelMetadata(admin, resolved);
    const { error: linkError } = await supabase.from("user_channels").insert({
      user_id: auth.profile.id,
      channel_id: channel.id,
    });
    if (linkError) {
      if (linkError.code === "23505") {
        return NextResponse.json(
          { error: "That channel is already in your library." },
          { status: 409 },
        );
      }
      return NextResponse.json({ error: "Could not add that channel to your library." }, { status: 500 });
    }

    let message: string | undefined;
    try {
      await refreshChannelCache(admin, channel, { force: true });
    } catch (error) {
      if (error instanceof YouTubeApiError && error.quotaExceeded) {
        message = "Channel saved. YouTube quota is currently exhausted; cached videos will appear when available.";
      } else {
        throw error;
      }
    }
    return NextResponse.json({ channel, message });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not add that channel." },
      { status: 502 },
    );
  }
}
