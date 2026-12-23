import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { resolveYouTubeChannel } from "@/lib/youtube/cache";
import { parseChannelInput } from "@/lib/youtube/parse";
import { MOCK_CHANNELS } from "@/lib/mock/seed";
import { z } from "zod";

const ResolveSchema = z.object({ input: z.string().trim().min(2).max(200) });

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
  const parsed = ResolveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a channel input." },
      { status: 400 },
    );
  }

  try {
    if (isMockMode()) {
      const input = parseChannelInput(parsed.data.input);
      const channel = MOCK_CHANNELS.find((item) =>
        input.kind === "id"
          ? item.youtubeChannelId === input.value
          : item.handle.replace(/^@/, "").toLowerCase() === input.value.toLowerCase(),
      );
      if (!channel) {
        return NextResponse.json(
          { error: "Choose one of the sample channels while Mock Mode is on." },
          { status: 404 },
        );
      }
      return NextResponse.json({
        channel: {
          youtubeChannelId: channel.youtubeChannelId,
          handle: channel.handle,
          title: channel.title,
          thumbnailUrl: channel.avatarUrl,
          uploadsPlaylistId: `uploads-${channel.youtubeChannelId}`,
        },
      });
    }

    return NextResponse.json({
      channel: await resolveYouTubeChannel(parsed.data.input),
    });
  } catch (error) {
    const quotaExceeded =
      error instanceof Error && "quotaExceeded" in error && error.quotaExceeded === true;
    return NextResponse.json(
      {
        error: quotaExceeded
          ? "YouTube quota is exhausted right now. Please try adding this channel later."
          : error instanceof Error
            ? error.message
            : "Could not resolve that channel.",
        quotaFallback: quotaExceeded,
      },
      { status: quotaExceeded ? 503 : 400 },
    );
  }
}
