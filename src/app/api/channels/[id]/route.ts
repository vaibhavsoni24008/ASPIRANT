import { NextResponse } from "next/server";
import { isMockMode } from "@/lib/env";
import { setMockSessionCookie } from "@/lib/security/auth";
import { authenticateApiRequest } from "@/lib/security/api";
import { RATE_LIMIT_PRESETS } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MOCK_CHANNELS } from "@/lib/mock/seed";
import { parseChannelInput } from "@/lib/youtube/parse";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(request: Request, context: RouteContext) {
  const auth = await authenticateApiRequest(
    request,
    "channels",
    RATE_LIMIT_PRESETS.channels,
  );
  if (auth.response) return auth.response;
  const { id } = await context.params;

  if (isMockMode()) {
    const selected = MOCK_CHANNELS.find((channel) => channel.id === id);
    if (!selected) {
      return NextResponse.json({ error: "Channel not found." }, { status: 404 });
    }
    const channels = auth.profile.channels.filter((input) => {
      try {
        const parsed = parseChannelInput(input);
        return parsed.kind !== "handle" ||
          parsed.value.toLowerCase() !== selected.handle.replace(/^@/, "").toLowerCase();
      } catch {
        return true;
      }
    });
    await setMockSessionCookie({ ...auth.profile, channels });
    return NextResponse.json({ removed: true });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("user_channels")
    .delete()
    .eq("user_id", auth.profile.id)
    .eq("channel_id", id);
  if (error) {
    return NextResponse.json({ error: "Could not remove that channel." }, { status: 500 });
  }
  return NextResponse.json({ removed: true });
}
