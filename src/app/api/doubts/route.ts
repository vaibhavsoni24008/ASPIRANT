import { NextResponse } from "next/server";
import { z } from "zod";
import { isMockMode } from "@/lib/env";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MOCK_CHANNELS, MOCK_VIDEOS } from "@/lib/mock/seed";
import { getOwnedVideo } from "@/lib/watch/access";

const DoubtSchema = z.object({
  videoId: z.string().min(1),
  timestampSeconds: z.number().int().min(0),
  question: z.string().trim().min(1).max(1000),
});

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(
    request,
    "videos",
    RATE_LIMIT_PRESETS.general,
  );
  if (auth.response) return auth.response;

  const videoId = new URL(request.url).searchParams.get("videoId");
  if (!videoId) {
    return NextResponse.json({ error: "Choose a video to load doubts." }, { status: 400 });
  }
  if (isMockMode()) {
    const video = MOCK_VIDEOS.find((item) => item.id === videoId);
    const chosen = video && auth.profile.channels.some((input) =>
      MOCK_CHANNELS.some(
        (channel) =>
          channel.id === video.channelId &&
          (input.toLowerCase() === channel.handle.toLowerCase() ||
            input.toLowerCase() === channel.title.toLowerCase()),
      ),
    );
    if (!chosen) return NextResponse.json({ error: "Video not found in your library." }, { status: 404 });
    return NextResponse.json({ doubts: [] });
  }

  const supabase = await createSupabaseServerClient();
  try {
    const video = await getOwnedVideo(supabase, auth.profile.id, videoId);
    if (!video) return NextResponse.json({ error: "Video not found in your library." }, { status: 404 });
    const { data, error } = await supabase
      .from("doubts")
      .select("id, timestamp_seconds, question, created_at")
      .eq("user_id", auth.profile.id)
      .eq("video_id", video.id)
      .order("created_at", { ascending: false });
    if (error) {
      return NextResponse.json({ error: "Could not load saved doubts." }, { status: 500 });
    }
    return NextResponse.json({
      doubts: (data ?? []).map((doubt) => ({
        id: doubt.id,
        timestampSeconds: doubt.timestamp_seconds,
        question: doubt.question,
        createdAt: doubt.created_at,
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not load doubts." },
      { status: 500 },
    );
  }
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
  const parsed = DoubtSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a doubt to save." },
      { status: 400 },
    );
  }

  if (isMockMode()) {
    const video = MOCK_VIDEOS.find((item) => item.id === parsed.data.videoId);
    const chosen = video && auth.profile.channels.some((input) =>
      MOCK_CHANNELS.some(
        (channel) =>
          channel.id === video.channelId &&
          (input.toLowerCase() === channel.handle.toLowerCase() ||
            input.toLowerCase() === channel.title.toLowerCase()),
      ),
    );
    if (!chosen) return NextResponse.json({ error: "Video not found in your library." }, { status: 404 });
    if (parsed.data.timestampSeconds > video.durationSeconds) {
      return NextResponse.json({ error: "Doubt timestamp is beyond the video duration." }, { status: 400 });
    }
    return NextResponse.json({
      doubt: { id: crypto.randomUUID(), ...parsed.data, createdAt: new Date().toISOString() },
    });
  }

  const supabase = await createSupabaseServerClient();
  try {
    const video = await getOwnedVideo(supabase, auth.profile.id, parsed.data.videoId);
    if (!video) return NextResponse.json({ error: "Video not found in your library." }, { status: 404 });
    if (parsed.data.timestampSeconds > video.duration_seconds) {
      return NextResponse.json({ error: "Doubt timestamp is beyond the video duration." }, { status: 400 });
    }
    const { data, error } = await supabase
      .from("doubts")
      .insert({
        user_id: auth.profile.id,
        video_id: video.id,
        timestamp_seconds: parsed.data.timestampSeconds,
        question: parsed.data.question,
      })
      .select("id, timestamp_seconds, question, created_at")
      .single();
    if (error || !data) {
      return NextResponse.json({ error: "Could not save your timestamped doubt." }, { status: 500 });
    }
    return NextResponse.json({
      doubt: {
        id: data.id,
        timestampSeconds: data.timestamp_seconds,
        question: data.question,
        createdAt: data.created_at,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save your doubt." },
      { status: 500 },
    );
  }
}
