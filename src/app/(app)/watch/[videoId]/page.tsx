import { notFound } from "next/navigation";
import { isMockMode } from "@/lib/env";
import { getCurrentUserProfile } from "@/lib/security/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getOwnedVideo } from "@/lib/watch/access";
import { MOCK_CHANNELS, MOCK_VIDEOS } from "@/lib/mock/seed";
import { WatchRoomClient } from "@/components/watch/WatchRoomClient";

export default async function WatchPage({
  params,
}: PageProps<"/watch/[videoId]">) {
  const { videoId } = await params;
  const profile = await getCurrentUserProfile();
  if (!profile) return null;

  if (isMockMode()) {
    const video = MOCK_VIDEOS.find((item) => item.id === videoId);
    const chosenChannel = video && MOCK_CHANNELS.find(
      (channel) =>
        channel.id === video.channelId &&
        profile.channels.some(
          (input) =>
            input.toLowerCase() === channel.handle.toLowerCase() ||
            input.toLowerCase() === channel.title.toLowerCase(),
        ),
    );
    if (!video || !chosenChannel) notFound();

    return (
      <WatchRoomClient
        mockMode
        userId={profile.id}
        video={{
          id: video.id,
          youtubeVideoId: video.youtubeVideoId,
          title: video.title,
          channelTitle: video.channelTitle,
          durationSeconds: video.durationSeconds,
          positionSeconds: 0,
          completed: false,
          watchLater: video.watchLater,
        }}
      />
    );
  }

  const supabase = await createSupabaseServerClient();
  const video = await getOwnedVideo(supabase, profile.id, videoId);
  if (!video) notFound();

  const { data: progress, error } = await supabase
    .from("watch_progress")
    .select("position_seconds, completed, watch_later")
    .eq("user_id", profile.id)
    .eq("video_id", video.id)
    .maybeSingle();
  if (error) {
    throw new Error(`Could not load playback progress: ${error.message}`);
  }

  const channel = Array.isArray(video.channels) ? video.channels[0] : video.channels;
  return (
    <WatchRoomClient
      mockMode={false}
      userId={profile.id}
      video={{
        id: video.id,
        youtubeVideoId: video.youtube_video_id,
        title: video.title,
        channelTitle: channel?.title ?? "YouTube channel",
        durationSeconds: video.duration_seconds,
        positionSeconds: progress?.position_seconds ?? 0,
        completed: progress?.completed ?? false,
        watchLater: progress?.watch_later ?? false,
      }}
    />
  );
}
