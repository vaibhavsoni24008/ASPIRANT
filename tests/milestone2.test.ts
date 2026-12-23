import { describe, expect, it } from "vitest";
import {
  parseChannelInput,
  parseIso8601Duration,
} from "@/lib/youtube/parse";
import {
  getIncrementalVideoIds,
  isChannelRefreshDue,
  isManualRefreshAllowed,
  isWithinYoutubeRetention,
  YOUTUBE_DATA_RETENTION_MS,
} from "@/lib/youtube/sync";

describe("Milestone 2 YouTube parsing", () => {
  it("normalizes channel handles and preserves channel IDs", () => {
    expect(parseChannelInput("@PhysicsLab")).toEqual({
      kind: "handle",
      value: "PhysicsLab",
    });
    expect(
      parseChannelInput("https://www.youtube.com/@PhysicsLab"),
    ).toEqual({ kind: "handle", value: "PhysicsLab" });
    expect(parseChannelInput("UC1234567890123456789012")).toEqual({
      kind: "id",
      value: "UC1234567890123456789012",
    });
  });

  it("rejects video URLs and non-YouTube hosts", () => {
    expect(() =>
      parseChannelInput("https://www.youtube.com/watch?v=abcdefghijk"),
    ).toThrow(/channel URL|@handle/i);
    expect(() => parseChannelInput("https://example.com/@PhysicsLab")).toThrow();
  });

  it("parses ISO-8601 durations with hours, days, and fractional seconds", () => {
    expect(parseIso8601Duration("PT1H12M30S")).toBe(4350);
    expect(parseIso8601Duration("P1DT2H")).toBe(93600);
    expect(parseIso8601Duration("PT2.9S")).toBe(2);
    expect(() => parseIso8601Duration("not-a-duration")).toThrow();
    expect(() => parseIso8601Duration("P1DT")).toThrow();
  });
});

describe("Milestone 2 refresh rules", () => {
  const now = Date.parse("2026-12-23T12:00:00.000Z");

  it("stops at the first recently known video but refreshes expired metadata", () => {
    const knownVideos = new Map([
      ["known-fresh", new Date(now - 5_000).toISOString()],
      ["known-expired", new Date(now - YOUTUBE_DATA_RETENTION_MS).toISOString()],
    ]);

    expect(
      getIncrementalVideoIds(
        [
          { videoId: "newest" },
          { videoId: "known-expired" },
          { videoId: "known-fresh" },
          { videoId: "older" },
        ],
        knownVideos,
        now,
      ),
    ).toEqual(["newest", "known-expired"]);
  });

  it("keeps the 30-day cutoff and one-hour/manual refresh windows exact", () => {
    expect(
      isWithinYoutubeRetention(
        new Date(now - YOUTUBE_DATA_RETENTION_MS + 1).toISOString(),
        now,
      ),
    ).toBe(true);
    expect(
      isWithinYoutubeRetention(
        new Date(now - YOUTUBE_DATA_RETENTION_MS).toISOString(),
        now,
      ),
    ).toBe(false);
    expect(isChannelRefreshDue(new Date(now - 60 * 60 * 1000).toISOString(), now)).toBe(true);
    expect(isManualRefreshAllowed(new Date(now - 60_000).toISOString(), now)).toBe(true);
    expect(isManualRefreshAllowed(new Date(now - 59_999).toISOString(), now)).toBe(false);
  });
});
