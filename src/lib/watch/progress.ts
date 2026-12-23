export interface ProgressThrottleOptions {
  minimumPositionChangeSeconds: number;
  minimumIntervalMs: number;
}

export const DEFAULT_PROGRESS_THROTTLE: ProgressThrottleOptions = {
  minimumPositionChangeSeconds: 5,
  minimumIntervalMs: 10_000,
};

export function shouldPersistProgress(
  previousPositionSeconds: number,
  nextPositionSeconds: number,
  lastSavedAtMs: number,
  nowMs: number = Date.now(),
  options: ProgressThrottleOptions = DEFAULT_PROGRESS_THROTTLE,
): boolean {
  return (
    Math.abs(nextPositionSeconds - previousPositionSeconds) >=
      options.minimumPositionChangeSeconds &&
    nowMs - lastSavedAtMs >= options.minimumIntervalMs
  );
}
