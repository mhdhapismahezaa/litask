"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { format, formatDistanceToNow } from "date-fns";
import {
  Pin,
  PinOff,
  Play,
  CalendarPlus,
  ArrowRight,
  X,
  AlertTriangle,
  Library,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { formatDurationCompact, formatSecondsHMS } from "@/src/lib/domain";
import type {
  DailyActivityPoint,
  LearningDayItem,
  VideoItem,
} from "@/src/lib/types";
import {
  Button,
  buttonVariants,
  EmptyState,
  ProgressBar,
  Skeleton,
  StatusLabel,
} from "@/src/components/ui/primitives";
import { VideoCard, VideoThumbnail } from "@/src/components/video-card";
import {
  ActivityBarChart,
  ActivityHeatmap,
} from "@/src/components/activity-charts";

interface DashboardPayload {
  continueLearning: VideoItem | null;
  todaySchedule: LearningDayItem | null;
  overview: {
    learningDaysCount: number;
    completedTimestampsCount: number;
    totalLearningSeconds: number;
    savedVideosCount: number;
  };
  recentVideos: VideoItem[];
  activity: {
    heatmap12w: DailyActivityPoint[];
    series7d: DailyActivityPoint[];
    series30d: DailyActivityPoint[];
    series12m: DailyActivityPoint[];
  };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pinPickerOpen, setPinPickerOpen] = useState(false);
  const [libraryOptions, setLibraryOptions] = useState<VideoItem[]>([]);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      const today = format(new Date(), "yyyy-MM-dd");
      const res = await authFetch(`/api/dashboard?today=${today}`);
      if (!res.ok) throw new Error("Failed to load dashboard.");
      const json = (await res.json()) as DashboardPayload;
      setData(json);
    } catch {
      setError("Unable to load your dashboard right now.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadDashboard();
    });
    return () => cancelAnimationFrame(id);
  }, [loadDashboard]);

  const togglePin = async (video: VideoItem, nextPinned: boolean) => {
    try {
      const res = await authFetch(`/api/videos/${video.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isPinned: nextPinned }),
      });
      if (!res.ok) throw new Error();
      toast.success(
        nextPinned ? "Video pinned to Continue Learning." : "Video unpinned.",
      );
      await loadDashboard();
      setPinPickerOpen(false);
    } catch {
      toast.error("Failed to update pinned video.");
    }
  };

  const openPinPicker = async () => {
    setPinPickerOpen(true);
    try {
      const res = await authFetch("/api/videos");
      if (res.ok) {
        const json = await res.json();
        setLibraryOptions(json.videos ?? []);
      }
    } catch {
      toast.error("Failed to load videos.");
    }
  };

  const cont = data?.continueLearning ?? null;
  const todaySched = data?.todaySchedule ?? null;
  const targetExceeded = todaySched
    ? todaySched.selectedDurationSeconds > todaySched.targetMinutes * 60
    : false;

  return (
    <AppShell>
      <div className="space-y-8">
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#F06C75]/35 bg-[#F06C75]/10 p-4 text-sm text-[#F06C75] flex items-center justify-between gap-4"
          >
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={loadDashboard}>
              Retry
            </Button>
          </div>
        )}

        {/* 1. Continue Learning */}
        <section aria-labelledby="continue-heading" className="space-y-3">
          <h2
            id="continue-heading"
            className="text-sm font-semibold text-[#E6EDF3]"
          >
            Continue Learning
          </h2>
          {loading ? (
            <Skeleton className="h-44 w-full" />
          ) : cont ? (
            <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-5 flex flex-col md:flex-row gap-5 items-stretch">
              <div className="w-full md:w-72 shrink-0 rounded-md overflow-hidden">
                <VideoThumbnail
                  src={cont.thumbnailUrl}
                  alt={cont.displayTitle}
                  durationSeconds={cont.durationSeconds}
                  className="md:h-full"
                />
              </div>
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#919EAD]">
                    <StatusLabel status={cont.progressStatus} />
                    <span aria-hidden="true">·</span>
                    <span>
                      {cont.channelName ||
                        cont.youtubeChannelName ||
                        "Unknown channel"}
                    </span>
                    {cont.isPinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#36C98F] font-medium">
                          Pinned
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-[#E6EDF3] leading-snug line-clamp-2">
                    {cont.displayTitle}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#919EAD] font-mono tabular-nums">
                    <span>
                      Last position:{" "}
                      {formatSecondsHMS(cont.lastPositionSeconds)} /{" "}
                      {formatSecondsHMS(cont.durationSeconds)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{cont.progressPercent}% complete</span>
                  </div>
                  <ProgressBar
                    value={cont.progressPercent}
                    className="max-w-md mt-2"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href={`/library/${cont.id}?resume=1`}
                    className={buttonVariants({
                      variant: "primary",
                      size: "sm",
                    })}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Continue Watching
                  </Link>
                  <Link
                    href={`/library/${cont.id}`}
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                    })}
                  >
                    Open Workspace
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => togglePin(cont, !cont.isPinned)}
                  >
                    {cont.isPinned ? (
                      <>
                        <PinOff className="h-3.5 w-3.5" />
                        Unpin
                      </>
                    ) : (
                      <>
                        <Pin className="h-3.5 w-3.5" />
                        Pin
                      </>
                    )}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={openPinPicker}>
                    Change Pinned Video
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<Library className="h-6 w-6" />}
              title="No active video in progress"
              description="Pin a video or start watching from your Library to pick up where you left off."
              action={
                <Link
                  href="/library"
                  className={buttonVariants({
                    variant: "secondary",
                    size: "sm",
                  })}
                >
                  Browse Library
                </Link>
              }
            />
          )}
        </section>

        {/* 2. Today's Schedule */}
        <section aria-labelledby="today-heading" className="space-y-3">
          <h2
            id="today-heading"
            className="text-sm font-semibold text-[#E6EDF3]"
          >
            Today&rsquo;s Schedule
          </h2>
          {loading ? (
            <Skeleton className="h-28 w-full" />
          ) : todaySched ? (
            <Link
              href={`/schedule/${todaySched.id}`}
              className="block rounded-lg border border-[#2A3441] bg-[#151B23] p-5 hover:border-[#3B4859] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F]"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#919EAD]">
                    <span className="font-mono text-[#E6EDF3] font-medium tabular-nums">
                      Day {todaySched.dayNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {todaySched.scheduleDate}
                    </span>
                    <span aria-hidden="true">·</span>
                    <StatusLabel status={todaySched.status} />
                    {todaySched.isSourceDeleted && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#F06C75] font-medium">
                          Source Deleted
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-[#E6EDF3] truncate">
                    {todaySched.videoTitleSnapshot}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#919EAD] tabular-nums">
                    <span>{todaySched.timestampCount} timestamps</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Target:{" "}
                      {formatDurationCompact(todaySched.targetMinutes * 60)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Selected content:{" "}
                      {formatDurationCompact(
                        todaySched.selectedDurationSeconds,
                      )}
                    </span>
                    {targetExceeded && (
                      <span className="inline-flex items-center gap-1 text-[#E9B44C] font-medium">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Exceeds target
                      </span>
                    )}
                  </div>
                </div>
                <div className="w-full sm:w-44 shrink-0 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#919EAD]">
                    <span>Progress</span>
                    <span className="font-mono tabular-nums text-[#E6EDF3]">
                      {todaySched.progressPercent}%
                    </span>
                  </div>
                  <ProgressBar
                    value={todaySched.progressPercent}
                    tone={targetExceeded ? "warning" : "accent"}
                  />
                </div>
              </div>
            </Link>
          ) : (
            <EmptyState
              icon={<CalendarPlus className="h-6 w-6" />}
              title="Nothing scheduled for today"
              description="Plan today's video and timestamps with a realistic study target."
              action={
                <Link
                  href="/schedule/new"
                  className={buttonVariants({
                    variant: "secondary",
                    size: "sm",
                  })}
                >
                  Create Learning Schedule
                </Link>
              }
            />
          )}
        </section>

        {/* 3. Learning Overview (4 metrics) */}
        <section aria-labelledby="overview-heading" className="space-y-3">
          <h2
            id="overview-heading"
            className="text-sm font-semibold text-[#E6EDF3]"
          >
            Learning Overview
          </h2>
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4">
                <p className="text-xs text-[#919EAD]">Learning Days</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#E6EDF3] tabular-nums">
                  {data?.overview.learningDaysCount ?? 0}
                </p>
              </div>
              <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4">
                <p className="text-xs text-[#919EAD]">Completed Timestamps</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#36C98F] tabular-nums">
                  {data?.overview.completedTimestampsCount ?? 0}
                </p>
              </div>
              <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4">
                <p className="text-xs text-[#919EAD]">Learning Time</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#E6EDF3] tabular-nums">
                  {formatDurationCompact(
                    data?.overview.totalLearningSeconds ?? 0,
                  )}
                </p>
              </div>
              <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4">
                <p className="text-xs text-[#919EAD]">Saved Videos</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-[#E6EDF3] tabular-nums">
                  {data?.overview.savedVideosCount ?? 0}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* 4. Recent Videos */}
        <section aria-labelledby="recent-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2
              id="recent-heading"
              className="text-sm font-semibold text-[#E6EDF3]"
            >
              Recent Videos
            </h2>
            <Link
              href="/library"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#36C98F] hover:underline whitespace-nowrap"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-60" />
              ))}
            </div>
          ) : data && data.recentVideos.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.recentVideos.map((v) => (
                <div key={v.id} className="space-y-1">
                  <VideoCard video={v} view="grid" />
                  <p className="text-[11px] text-[#6B7785] px-1">
                    {v.lastWatchedAt
                      ? `Accessed ${formatDistanceToNow(new Date(v.lastWatchedAt), { addSuffix: true })}`
                      : `Added ${formatDistanceToNow(new Date(v.createdAt), { addSuffix: true })}`}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No videos yet"
              description="Add your first YouTube video in My Library to begin organizing timestamps."
            />
          )}
        </section>

        {/* 5. Learning Activity */}
        <section aria-labelledby="activity-heading" className="space-y-3">
          <h2
            id="activity-heading"
            className="text-sm font-semibold text-[#E6EDF3]"
          >
            Learning Activity
          </h2>
          {loading || !data ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-7">
                <ActivityBarChart
                  series7d={data.activity.series7d}
                  series30d={data.activity.series30d}
                  series12m={data.activity.series12m}
                />
              </div>
              <div className="xl:col-span-5">
                <ActivityHeatmap
                  points={data.activity.heatmap12w}
                  title="12-Week Activity"
                  subtitle="Click any day to inspect playback and completed timestamps."
                />
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Change Pinned Video Dialog */}
      <Dialog.Root open={pinPickerOpen} onOpenChange={setPinPickerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg max-h-[80vh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#2A3441] bg-[#151B23] p-5 focus:outline-none">
            <div className="flex items-center justify-between mb-4">
              <Dialog.Title className="text-sm font-semibold text-[#E6EDF3]">
                Choose Pinned Video
              </Dialog.Title>
              <button
                type="button"
                onClick={() => setPinPickerOpen(false)}
                aria-label="Close"
                className="h-8 w-8 rounded flex items-center justify-center text-[#919EAD] hover:bg-[#1C2530] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {libraryOptions.length === 0 ? (
              <p className="text-xs text-[#919EAD] py-6 text-center">
                No videos in your Library.
              </p>
            ) : (
              <div className="space-y-2">
                {libraryOptions.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => togglePin(v, true)}
                    className="w-full p-2.5 rounded-md border border-[#2A3441] bg-[#0D1117] hover:border-[#36C98F] flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#E6EDF3] truncate">
                        {v.displayTitle}
                      </p>
                      <p className="text-[11px] text-[#919EAD] truncate">
                        {v.channelName || v.youtubeChannelName || "Unknown"} ·{" "}
                        {v.progressPercent}%
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#36C98F] shrink-0">
                      {v.isPinned ? "Pinned" : "Pin"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AppShell>
  );
}
