import { describe, expect, it } from "vitest";
import { formatDuration, getProgressPercent } from "@/lib/utils";
import { isAiEnabled, isMockMode } from "@/lib/env";
import {
  MOCK_CHANNELS,
  MOCK_LECTURE_PACK_PREVIEW,
  MOCK_VIDEOS,
} from "@/lib/mock/seed";

describe("Milestone 0 utilities", () => {
  it("formats durations under and over one hour", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(185)).toBe("3:05");
    expect(formatDuration(3661)).toBe("1:01:01");
  });

  it("clamps progress percentages between 0 and 100", () => {
    expect(getProgressPercent(0, 100)).toBe(0);
    expect(getProgressPercent(50, 200)).toBe(25);
    expect(getProgressPercent(500, 100)).toBe(100);
    expect(getProgressPercent(10, 0)).toBe(0);
  });
});

describe("Milestone 0 env defaults", () => {
  it("defaults MOCK_MODE to true and AI_ENABLED to false", () => {
    expect(isMockMode()).toBe(true);
    expect(isAiEnabled()).toBe(false);
  });
});

describe("Milestone 0 mock seed invariants", () => {
  it("includes channels, videos, and local SVG thumbnails", () => {
    expect(MOCK_CHANNELS.length).toBeGreaterThanOrEqual(3);
    expect(MOCK_VIDEOS.length).toBeGreaterThanOrEqual(4);
    for (const video of MOCK_VIDEOS) {
      expect(video.thumbnailUrl.startsWith("/mock/")).toBe(true);
      expect(video.thumbnailUrl.endsWith(".svg")).toBe(true);
      expect(video.durationSeconds).toBeGreaterThan(0);
    }
  });

  it("labels sample quiz question as AI practice with valid timestamp", () => {
    const sourceVideo = MOCK_VIDEOS.find(
      (v) => v.id === MOCK_LECTURE_PACK_PREVIEW.videoId,
    );
    expect(sourceVideo).toBeDefined();
    expect(MOCK_LECTURE_PACK_PREVIEW.sampleQuiz.label).toBe("AI practice");
    expect(MOCK_LECTURE_PACK_PREVIEW.sampleQuiz.startSeconds).toBeGreaterThanOrEqual(0);
    expect(MOCK_LECTURE_PACK_PREVIEW.sampleQuiz.startSeconds).toBeLessThanOrEqual(
      sourceVideo!.durationSeconds,
    );
  });
});
