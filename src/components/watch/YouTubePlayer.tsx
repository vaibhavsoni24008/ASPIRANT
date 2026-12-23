"use client";

import { useEffect, useRef } from "react";

interface YouTubePlayerProps {
  videoId: string;
  startAtSeconds: number;
  onPosition: (positionSeconds: number, playing: boolean) => void;
  onEnded: () => void;
  onReady: (durationSeconds: number) => void;
  onError: () => void;
}

interface YouTubePlayerInstance {
  destroy(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
}

interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      width: string;
      height: string;
      videoId: string;
      playerVars: Record<string, number | string>;
      events: {
        onReady: (event: { target: YouTubePlayerInstance }) => void;
        onStateChange: (event: { data: number; target: YouTubePlayerInstance }) => void;
        onError: () => void;
      };
    },
  ) => YouTubePlayerInstance;
  PlayerState: { PLAYING: number; ENDED: number };
}

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function YouTubePlayer({
  videoId,
  startAtSeconds,
  onPosition,
  onEnded,
  onReady,
  onError,
}: YouTubePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const playerReadyRef = useRef(false);
  const initialSeekRef = useRef(startAtSeconds);
  const callbacksRef = useRef({ onPosition, onEnded, onReady, onError });

  useEffect(() => {
    callbacksRef.current = { onPosition, onEnded, onReady, onError };
  }, [onPosition, onEnded, onReady, onError]);

  useEffect(() => {
    let active = true;
    let script: HTMLScriptElement | null = null;
    const previousCallback = window.onYouTubeIframeAPIReady;

    function createPlayer() {
      if (!active || !hostRef.current || !window.YT?.Player) return;
      playerRef.current = new window.YT.Player(hostRef.current, {
        width: "100%",
        height: "100%",
        videoId,
        playerVars: {
          rel: 0,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady(event) {
            playerReadyRef.current = true;
            if (initialSeekRef.current > 0) {
              event.target.seekTo(initialSeekRef.current, true);
            }
            callbacksRef.current.onReady(event.target.getDuration());
          },
          onStateChange(event) {
            const playing = event.data === window.YT?.PlayerState.PLAYING;
            callbacksRef.current.onPosition(
              Math.floor(event.target.getCurrentTime() || 0),
              playing,
            );
            if (event.data === window.YT?.PlayerState.ENDED) {
              callbacksRef.current.onEnded();
            }
          },
          onError() {
            callbacksRef.current.onError();
          },
        },
      });
    }

    window.onYouTubeIframeAPIReady = createPlayer;
    if (window.YT?.Player) {
      createPlayer();
    } else {
      script = document.querySelector<HTMLScriptElement>(
        'script[src="https://www.youtube.com/iframe_api"]',
      );
      if (!script) {
        script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        script.onerror = () => callbacksRef.current.onError();
        document.head.appendChild(script);
      }
    }

    return () => {
      active = false;
      playerReadyRef.current = false;
      if (window.onYouTubeIframeAPIReady === createPlayer) {
        window.onYouTubeIframeAPIReady = previousCallback;
      }
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [videoId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const player = playerRef.current;
      if (
        !playerReadyRef.current ||
        !player ||
        typeof player.getPlayerState !== "function" ||
        player.getPlayerState() !== window.YT?.PlayerState.PLAYING
      ) {
        return;
      }
      callbacksRef.current.onPosition(
        Math.floor(player.getCurrentTime() || 0),
        true,
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="watch-player-shell">
      <div className="watch-player-box">
        <div
          ref={hostRef}
          className="youtube-player watch-player-host"
          aria-label="Official YouTube video player"
        />
      </div>
    </div>
  );
}
