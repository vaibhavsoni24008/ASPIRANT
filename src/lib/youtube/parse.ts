import { ChannelInputSchema } from "@/lib/validation/auth";

export type ParsedChannelInput =
  | { kind: "handle"; value: string }
  | { kind: "id"; value: string };

export function parseChannelInput(input: string): ParsedChannelInput {
  const parsedInput = ChannelInputSchema.safeParse(input);
  if (!parsedInput.success) {
    throw new Error(
      parsedInput.error.issues[0]?.message ?? "Enter a valid YouTube channel.",
    );
  }

  const value = parsedInput.data.trim();
  if (/^UC[A-Za-z0-9_-]{22}$/.test(value)) {
    return { kind: "id", value };
  }

  if (value.startsWith("@")) {
    return { kind: "handle", value: value.slice(1) };
  }

  const url = new URL(value);
  const handle = url.pathname.match(/^\/@([A-Za-z0-9._-]{2,60})\/?$/);
  if (handle?.[1]) return { kind: "handle", value: handle[1] };

  const channelId = url.pathname.match(/^\/channel\/(UC[A-Za-z0-9_-]{22})\/?$/);
  if (channelId?.[1]) return { kind: "id", value: channelId[1] };

  throw new Error("Paste a YouTube channel URL or an @handle, not a video link.");
}

export function parseIso8601Duration(duration: string): number {
  const match = duration.match(
    /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/,
  );
  if (
    !match ||
    !match.slice(1).some((part) => part !== undefined) ||
    /T$/.test(duration)
  ) {
    throw new Error(`Invalid YouTube duration: ${duration}`);
  }

  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  return Math.floor(days * 86400 + hours * 3600 + minutes * 60 + seconds);
}
