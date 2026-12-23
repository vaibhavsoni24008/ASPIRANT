import type { LocalVideoProgress } from "@/lib/watch/local-progress";

export type LibraryView =
  | "all"
  | "playlists"
  | "continue"
  | "watch-later"
  | "channel"
  | "playlist";

interface VideoProgressFields {
  positionSeconds: number;
  completed: boolean;
  watchLater: boolean;
  playlistIds: string[];
}

export function mergeLocalVideoProgress<T extends VideoProgressFields>(
  video: T,
  local: LocalVideoProgress | null,
): T {
  return local
    ? {
        ...video,
        positionSeconds: local.positionSeconds,
        completed: local.completed,
        watchLater: local.watchLater,
      }
    : video;
}

export function filterLibraryVideos<T extends VideoProgressFields>(
  videos: T[],
  view: LibraryView,
  selectedPlaylistId: string | null,
): T[] {
  return videos.filter((video) => {
    if (view === "continue" && (video.positionSeconds <= 0 || video.completed)) return false;
    if (view === "watch-later" && !video.watchLater) return false;
    if (
      view === "playlist" &&
      selectedPlaylistId &&
      !video.playlistIds.includes(selectedPlaylistId)
    ) {
      return false;
    }
    return true;
  });
}
