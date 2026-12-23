import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface OwnedVideo {
  id: string;
  youtube_video_id: string;
  channel_id: string;
  title: string;
  duration_seconds: number;
  channels: { title: string } | { title: string }[] | null;
}

export async function getOwnedVideo(
  supabase: SupabaseClient,
  userId: string,
  videoId: string,
): Promise<OwnedVideo | null> {
  const { data: links, error: linksError } = await supabase
    .from("user_channels")
    .select("channel_id")
    .eq("user_id", userId);
  if (linksError) {
    throw new Error(`Could not verify the selected channel: ${linksError.message}`);
  }
  const channelIds = (links ?? []).map((link) => link.channel_id);
  if (channelIds.length === 0) return null;

  const { data, error } = await supabase
    .from("videos")
    .select("id, youtube_video_id, channel_id, title, duration_seconds, channels!inner(title)")
    .eq("id", videoId)
    .in("channel_id", channelIds)
    .eq("is_embeddable", true)
    .eq("privacy_status", "public")
    .maybeSingle();
  if (error) {
    throw new Error(`Could not load the selected video: ${error.message}`);
  }
  return (data as OwnedVideo | null) ?? null;
}
