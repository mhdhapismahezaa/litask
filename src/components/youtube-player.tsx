"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { format } from "date-fns";
import { authFetch } from "@/src/lib/supabase";
import {
  shouldAutoCompleteTimestamp,
  type TimestampStatus,
} from "@/src/lib/domain";
import type { TimestampItem } from "@/src/lib/types";

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (ev: { target: YTPlayerInstance }) => void;
            onStateChange?: (ev: {
              data: number;
              target: YTPlayerInstance;
            }) => void;
          };
        },
      ) => YTPlayerInstance;
      PlayerState?: {
        PLAYING: number;
        PAUSED: number;
        ENDED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  pauseVideo: () => void;
  playVideo: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

export interface YouTubePlayerHandle {
  seekTo: (seconds: number, autoPlay?: boolean) => void;
  pause: () => void;
  getCurrentTime: () => number;
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const existing = document.getElementById("yt-iframe-api");
    if (existing) {
      const check = setInterval(() => {
        if (window.YT?.Player) {
          clearInterval(check);
          resolve();
        }
      }, 100);
      return;
    }

    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve();
    };

    const tag = document.createElement("script");
    tag.id = "yt-iframe-api";
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  });

  return ytApiPromise;
}

export const YouTubePlayer = forwardRef<
  YouTubePlayerHandle,
  {
    youtubeVideoId: string;
    videoDbId: string;
    initialPositionSeconds: number;
    timestamps: TimestampItem[];
    learningDayId?: string | null;
    onTimeUpdate?: (seconds: number) => void;
    onDurationDetected?: (seconds: number) => void;
    onAutoCompleteTimestamp?: (
      timestampId: string,
      nextStatus: TimestampStatus,
    ) => void;
  }
>(function YouTubePlayer(
  {
    youtubeVideoId,
    videoDbId,
    initialPositionSeconds,
    timestamps,
    learningDayId,
    onTimeUpdate,
    onDurationDetected,
    onAutoCompleteTimestamp,
  },
  ref,
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const timestampsRef = useRef<TimestampItem[]>(timestamps);
  timestampsRef.current = timestamps;
  const learningDayIdRef = useRef(learningDayId);
  learningDayIdRef.current = learningDayId;

  const isPlayingRef = useRef(false);
  const wasSeekedRef = useRef(false);
  const lastTimeRef = useRef(initialPositionSeconds);
  const activeWatchedSecRef = useRef(0);
  const pendingCompletedDeltaRef = useRef(0);
  const sessionKeyRef = useRef("");
  const sessionStartRef = useRef("");
  const lastFlushedSecRef = useRef(0);

  if (!sessionKeyRef.current && typeof window !== "undefined") {
    sessionKeyRef.current = `${videoDbId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStartRef.current = new Date().toISOString();
  }

  const flushActivity = async (forcePosition?: number) => {
    const watched = Math.floor(activeWatchedSecRef.current);
    const completedDelta = pendingCompletedDeltaRef.current;
    if (
      watched <= lastFlushedSecRef.current &&
      completedDelta === 0 &&
      forcePosition === undefined
    ) {
      return;
    }

    const pos = Math.floor(forcePosition ?? lastTimeRef.current ?? 0);
    lastFlushedSecRef.current = watched;
    pendingCompletedDeltaRef.current = 0;

    try {
      await authFetch("/api/activity", {
        method: "POST",
        body: JSON.stringify({
          sessionKey: sessionKeyRef.current,
          activityDate: format(new Date(), "yyyy-MM-dd"),
          videoId: videoDbId,
          learningDayId: learningDayIdRef.current || null,
          watchedSeconds: watched,
          completedTimestampsDelta: completedDelta,
          startedAt: sessionStartRef.current,
          endedAt: new Date().toISOString(),
          lastPositionSeconds: pos,
        }),
      });
    } catch {
      // Restore unsent completion delta on transient network failure
      pendingCompletedDeltaRef.current += completedDelta;
    }
  };

  useImperativeHandle(ref, () => ({
    seekTo: (seconds: number, autoPlay = false) => {
      const safe = Math.max(0, Math.floor(seconds));
      wasSeekedRef.current = true;
      lastTimeRef.current = safe;
      try {
        playerRef.current?.seekTo(safe, true);
        if (autoPlay) playerRef.current?.playVideo();
      } catch {
        // Player not yet ready
      }
      setTimeout(() => {
        wasSeekedRef.current = false;
      }, 1500);
    },
    pause: () => {
      try {
        playerRef.current?.pauseVideo();
      } catch {
        // Ignore if not ready
      }
    },
    getCurrentTime: () => {
      try {
        return Math.floor(
          playerRef.current?.getCurrentTime() ?? lastTimeRef.current,
        );
      } catch {
        return Math.floor(lastTimeRef.current);
      }
    },
  }));

  useEffect(() => {
    let mounted = true;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let flushTimer: ReturnType<typeof setInterval> | null = null;

    void loadYouTubeIframeApi().then(() => {
      if (!mounted || !hostRef.current || !window.YT?.Player) return;

      const mountEl = document.createElement("div");
      hostRef.current.innerHTML = "";
      hostRef.current.appendChild(mountEl);

      playerRef.current = new window.YT.Player(mountEl, {
        videoId: youtubeVideoId,
        playerVars: {
          enablejsapi: 1,
          rel: 0,
          modestbranding: 1,
          start: Math.max(0, Math.floor(initialPositionSeconds)),
          playsinline: 1,
        },
        events: {
          onReady: (ev) => {
            if (!mounted) return;
            const dur = Math.floor(ev.target.getDuration() || 0);
            if (dur > 0) onDurationDetected?.(dur);
            if (initialPositionSeconds > 0) {
              lastTimeRef.current = initialPositionSeconds;
            }
          },
          onStateChange: (ev) => {
            const playingState = window.YT?.PlayerState?.PLAYING ?? 1;
            const wasPlaying = isPlayingRef.current;
            isPlayingRef.current = ev.data === playingState;
            if (wasPlaying && !isPlayingRef.current) {
              const cur = Math.floor(
                ev.target.getCurrentTime() || lastTimeRef.current,
              );
              void flushActivity(cur);
            }
          },
        },
      });

      // 1-second playback ticker strictly counting PLAYING time (never paused/idle)
      pollTimer = setInterval(() => {
        const player = playerRef.current;
        if (!player || !isPlayingRef.current) return;
        let current = 0;
        try {
          current = player.getCurrentTime();
        } catch {
          return;
        }
        const prev = lastTimeRef.current;
        lastTimeRef.current = current;
        onTimeUpdate?.(current);

        // Count active playback time (strictly forward <= 2.5s tick)
        const delta = current - prev;
        if (delta > 0 && delta <= 2.5) {
          activeWatchedSecRef.current += delta;
        }

        // Check contiguous auto-completion on timestamps
        for (const ts of timestampsRef.current) {
          if (
            shouldAutoCompleteTimestamp({
              previousTime: prev,
              currentTime: current,
              endTime: ts.endSeconds,
              isPlaying: isPlayingRef.current,
              wasSeeked: wasSeekedRef.current,
              currentStatus: ts.status,
            })
          ) {
            pendingCompletedDeltaRef.current += 1;
            onAutoCompleteTimestamp?.(ts.id, "completed");
          }
        }
      }, 1000);

      // Flush every 10s while playing
      flushTimer = setInterval(() => {
        if (isPlayingRef.current) {
          void flushActivity();
        }
      }, 10000);
    });

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        void flushActivity();
      }
    };
    const handlePageHide = () => {
      void flushActivity();
    };
    window.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      mounted = false;
      window.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      if (pollTimer) clearInterval(pollTimer);
      if (flushTimer) clearInterval(flushTimer);
      void flushActivity();
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
    };
    // Mount YouTube player strictly once per youtubeVideoId / videoDbId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeVideoId, videoDbId]);

  return (
    <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-black border border-[#2A3441]">
      <div
        ref={hostRef}
        className="w-full h-full [&_iframe]:w-full [&_iframe]:h-full"
      />
    </div>
  );
});
