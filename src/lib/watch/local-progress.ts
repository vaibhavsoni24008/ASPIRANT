"use client";

import { z } from "zod";

const LocalProgressSchema = z.object({
  positionSeconds: z.number().int().min(0),
  completed: z.boolean(),
  watchLater: z.boolean(),
});

export type LocalVideoProgress = z.infer<typeof LocalProgressSchema>;

function storageKey(userId: string, videoId: string): string {
  return `aspirant:video-progress:${encodeURIComponent(userId)}:${encodeURIComponent(videoId)}`;
}

export function readLocalVideoProgress(
  userId: string,
  videoId: string,
): LocalVideoProgress | null {
  const key = storageKey(userId, videoId);
  return parseLocalVideoProgress(window.localStorage.getItem(key), key);
}

export function parseLocalVideoProgress(
  value: string | null,
  key?: string,
): LocalVideoProgress | null {
  if (!value) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    if (key) window.localStorage.removeItem(key);
    return null;
  }
  const result = LocalProgressSchema.safeParse(parsed);
  if (!result.success) {
    if (key) window.localStorage.removeItem(key);
    return null;
  }
  return result.data;
}

export function subscribeToLocalVideoProgress(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("aspirant:video-progress", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("aspirant:video-progress", listener);
  };
}

export function getLocalVideoProgressSnapshot(userId: string, videoId: string): string | null {
  try {
    return window.localStorage.getItem(storageKey(userId, videoId));
  } catch {
    return null;
  }
}

export function writeLocalVideoProgress(
  userId: string,
  videoId: string,
  progress: LocalVideoProgress,
): void {
  window.localStorage.setItem(storageKey(userId, videoId), JSON.stringify(progress));
  window.dispatchEvent(new Event("aspirant:video-progress"));
}
