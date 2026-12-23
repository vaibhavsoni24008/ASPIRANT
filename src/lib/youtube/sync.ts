export const YOUTUBE_DATA_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
export const CHANNEL_REFRESH_INTERVAL_MS = 60 * 60 * 1000;
export const MANUAL_REFRESH_COOLDOWN_MS = 60 * 1000;

export interface UploadItem {
  videoId: string;
}

export function isYoutubeDataFresh(
  fetchedAt: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!fetchedAt) return false;
  const fetchedAtMs = Date.parse(fetchedAt);
  return Number.isFinite(fetchedAtMs) &&
    nowMs - fetchedAtMs < YOUTUBE_DATA_RETENTION_MS;
}

export function isChannelRefreshDue(
  lastCheckedAt: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!lastCheckedAt) return true;
  const checkedAtMs = Date.parse(lastCheckedAt);
  return !Number.isFinite(checkedAtMs) ||
    nowMs - checkedAtMs >= CHANNEL_REFRESH_INTERVAL_MS;
}

export function isManualRefreshAllowed(
  lastCheckedAt: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!lastCheckedAt) return true;
  const checkedAtMs = Date.parse(lastCheckedAt);
  return !Number.isFinite(checkedAtMs) ||
    nowMs - checkedAtMs >= MANUAL_REFRESH_COOLDOWN_MS;
}

export function getIncrementalVideoIds(
  items: UploadItem[],
  knownFetchedAt: ReadonlyMap<string, string>,
  nowMs: number = Date.now(),
): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    if (knownFetchedAt.has(item.videoId) &&
        isYoutubeDataFresh(knownFetchedAt.get(item.videoId), nowMs)) {
      break;
    }
    if (!seen.has(item.videoId)) {
      seen.add(item.videoId);
      candidates.push(item.videoId);
    }
  }

  return candidates;
}

export function isWithinYoutubeRetention(
  fetchedAt: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  return isYoutubeDataFresh(fetchedAt, nowMs);
}
