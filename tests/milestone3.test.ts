import { describe, expect, it } from "vitest";
import {
  filterLibraryVideos,
  mergeLocalVideoProgress,
} from "@/lib/watch/library";
import { shouldPersistProgress } from "@/lib/watch/progress";

describe("Milestone 3 playback progress throttling", () => {
  const throttle = {
    minimumPositionChangeSeconds: 5,
    minimumIntervalMs: 10_000,
  };

  it("saves after both the position delta and minimum interval are reached", () => {
    expect(shouldPersistProgress(100, 105, 10_000, 20_000, throttle)).toBe(true);
    expect(shouldPersistProgress(100, 104, 10_000, 20_000, throttle)).toBe(false);
    expect(shouldPersistProgress(100, 110, 10_000, 19_999, throttle)).toBe(false);
  });

  describe("Mock Mode library progress", () => {
    const video = {
      id: "lecture-1",
      positionSeconds: 0,
      completed: false,
      watchLater: true,
      playlistIds: [],
    };

    it("uses locally saved Watch Later state before filtering the library", () => {
      const merged = mergeLocalVideoProgress(video, {
        positionSeconds: 0,
        completed: false,
        watchLater: false,
      });

      expect(filterLibraryVideos([merged], "watch-later", null)).toEqual([]);
    });

    it("includes locally progressed videos in Continue watching", () => {
      const merged = mergeLocalVideoProgress(video, {
        positionSeconds: 45,
        completed: false,
        watchLater: false,
      });

      expect(filterLibraryVideos([merged], "continue", null)).toEqual([merged]);
    });
  });

  it("treats a seek in either direction as progress movement", () => {
    expect(shouldPersistProgress(120, 110, 1_000, 11_000, throttle)).toBe(true);
  });
});
