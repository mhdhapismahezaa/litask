"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Pin,
  PinOff,
  Clock,
  RefreshCw,
  Edit3,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import {
  calculateWeightedProgress,
  formatSecondsHMS,
  type TimestampStatus,
} from "@/src/lib/domain";
import type {
  CategoryItem,
  ChannelItem,
  TagItem,
  TimestampItem,
  VideoItem,
} from "@/src/lib/types";
import {
  Button,
  buttonVariants,
  ProgressBar,
  Skeleton,
  StatusLabel,
} from "@/src/components/ui/primitives";
import {
  YouTubePlayer,
  type YouTubePlayerHandle,
} from "@/src/components/youtube-player";
import { TimestampManager } from "@/src/components/timestamp-manager";
import { NotesEditor } from "@/src/components/notes-editor";
import {
  EditVideoModal,
  RefreshMetadataModal,
} from "@/src/components/video-metadata-modals";
import { ConfirmDialog } from "@/src/components/confirm-dialog";
import { cn } from "@/lib/utils";

export default function VideoWorkspacePage() {
  const { videoId } = useParams<{ videoId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const initialSeekParam = Number(searchParams.get("t") ?? "0");
  const initialTsParam = searchParams.get("ts");
  const learningDayId = searchParams.get("dayId");

  const playerRef = useRef<YouTubePlayerHandle>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  const [video, setVideo] = useState<VideoItem | null>(null);
  const [timestamps, setTimestamps] = useState<TimestampItem[]>([]);
  const [videoNoteJson, setVideoNoteJson] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [tags, setTags] = useState<TagItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [leftRatio, setLeftRatio] = useState(65);
  const [mobileTab, setMobileTab] = useState<"player" | "timestamps" | "notes">(
    "player",
  );
  const [notesMode, setNotesMode] = useState<"video" | "timestamp">("video");
  const [activeTimestampId, setActiveTimestampId] = useState<string | null>(
    initialTsParam,
  );
  const [activeTsNoteJson, setActiveTsNoteJson] = useState<Record<
    string,
    unknown
  > | null>(null);
  const [currentTime, setCurrentTime] = useState(0);

  const [editOpen, setEditOpen] = useState(false);
  const [refreshOpen, setRefreshOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    if (!user || !videoId) return;
    setLoading(true);
    try {
      const [wsRes, chRes, catRes, tagRes] = await Promise.all([
        authFetch(`/api/videos/${videoId}`),
        authFetch("/api/channels"),
        authFetch("/api/categories"),
        authFetch("/api/tags"),
      ]);
      if (wsRes.status === 404 || wsRes.status === 400) {
        setNotFound(true);
        return;
      }
      if (!wsRes.ok) throw new Error();
      const ws = await wsRes.json();
      setVideo(ws.video);
      setTimestamps(ws.timestamps ?? []);
      setVideoNoteJson(ws.notes?.contentJson ?? null);
      setCurrentTime(
        initialSeekParam > 0
          ? initialSeekParam
          : (ws.video.lastPositionSeconds ?? 0),
      );
      if (chRes.ok) setChannels((await chRes.json()).channels ?? []);
      if (catRes.ok) setCategories((await catRes.json()).categories ?? []);
      if (tagRes.ok) setTags((await tagRes.json()).tags ?? []);
    } catch {
      toast.error("Failed to load workspace.");
    } finally {
      setLoading(false);
    }
  }, [user, videoId, initialSeekParam]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadWorkspace();
    });
    return () => cancelAnimationFrame(id);
  }, [loadWorkspace]);

  const loadTimestampNote = async (tsId: string) => {
    try {
      const res = await authFetch(`/api/timestamps/${tsId}/notes`);
      if (res.ok) {
        const data = await res.json();
        setActiveTsNoteJson(data.note?.contentJson ?? null);
      }
    } catch {
      toast.error("Failed to load timestamp notes.");
    }
  };

  const handleOpenTimestampNotes = async (ts: TimestampItem) => {
    setActiveTimestampId(ts.id);
    setNotesMode("timestamp");
    setMobileTab("notes");
    playerRef.current?.pause();
    await loadTimestampNote(ts.id);
  };

  const handleSelectSeek = (ts: TimestampItem) => {
    setActiveTimestampId(ts.id);
    playerRef.current?.seekTo(ts.startSeconds, true);
    if (window.innerWidth < 1024) {
      setMobileTab("player");
    }
  };

  const handleMobileTabChange = (next: "player" | "timestamps" | "notes") => {
    if (mobileTab === "player" && next !== "player") {
      playerRef.current?.pause();
    }
    setMobileTab(next);
  };

  const handleAutoComplete = async (
    tsId: string,
    nextStatus: TimestampStatus,
  ) => {
    setTimestamps((prev) =>
      prev.map((t) => (t.id === tsId ? { ...t, status: nextStatus } : t)),
    );
    try {
      await authFetch(`/api/timestamps/${tsId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: nextStatus,
          ...(learningDayId ? { learningDayId } : {}),
        }),
      });
    } catch {
      // Soft failure handled on next load
    }
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();

    const onMove = (ev: MouseEvent) => {
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setLeftRatio(Math.max(45, Math.min(78, pct)));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const togglePin = async () => {
    if (!video) return;
    try {
      const res = await authFetch(`/api/videos/${video.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isPinned: !video.isPinned }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setVideo(data.video);
      toast.success(data.video.isPinned ? "Pinned to Dashboard." : "Unpinned.");
    } catch {
      toast.error("Failed to update pin.");
    }
  };

  const toggleWatchLater = async () => {
    if (!video) return;
    try {
      if (video.isWatchLater) {
        const res = await authFetch(`/api/watch-later/${video.id}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error();
        setVideo({ ...video, isWatchLater: false });
        toast.success("Removed from Watch Later.");
      } else {
        const res = await authFetch("/api/watch-later", {
          method: "POST",
          body: JSON.stringify({ videoId: video.id }),
        });
        if (!res.ok) throw new Error();
        setVideo({ ...video, isWatchLater: true });
        toast.success("Added to Watch Later.");
      }
    } catch {
      toast.error("Failed to update Watch Later.");
    }
  };

  const confirmDelete = async () => {
    if (!video) return;
    setDeleting(true);
    try {
      const res = await authFetch(`/api/videos/${video.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Video permanently deleted.");
      router.replace("/library");
    } catch {
      toast.error("Failed to delete video.");
      setDeleting(false);
    }
  };

  const computedProgress = calculateWeightedProgress(
    timestamps.map((t) => ({
      startSeconds: t.startSeconds,
      endSeconds: t.endSeconds,
      status: t.status,
    })),
  );
  const outOfRangeCount = timestamps.filter((t) => t.isOutOfRange).length;
  const activeTimestamp =
    timestamps.find((t) => t.id === activeTimestampId) ?? null;

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Skeleton className="lg:col-span-8 h-[420px]" />
            <Skeleton className="lg:col-span-4 h-[420px]" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (notFound || !video) {
    return (
      <AppShell>
        <div className="py-16 text-center space-y-4">
          <h1 className="text-lg font-semibold text-[#E6EDF3]">
            Video not found
          </h1>
          <p className="text-sm text-[#919EAD]">
            This video may have been deleted or belongs to another account.
          </p>
          <Link
            href="/library"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Back to My Library
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-5">
        {/* Top Workspace Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Link
            href="/library"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#919EAD] hover:text-[#E6EDF3] w-fit"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            My Library
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={togglePin}>
              {video.isPinned ? (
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
            <Button variant="ghost" size="sm" onClick={toggleWatchLater}>
              <Clock className="h-3.5 w-3.5" />
              {video.isWatchLater ? "In Watch Later" : "Watch Later"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRefreshOpen(true)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh Metadata
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </div>

        {/* Mobile Tab Switcher (keeps player mounted to preserve playback state) */}
        <div
          role="tablist"
          aria-label="Workspace panels"
          className="lg:hidden grid grid-cols-3 rounded-md border border-[#2A3441] bg-[#151B23] p-1 gap-1"
        >
          {(
            [
              { id: "player", label: "Player" },
              { id: "timestamps", label: `Timestamps (${timestamps.length})` },
              { id: "notes", label: "Notes" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mobileTab === tab.id}
              onClick={() => handleMobileTabChange(tab.id)}
              className={cn(
                "h-8 rounded text-xs font-medium transition-colors whitespace-nowrap cursor-pointer",
                mobileTab === tab.id
                  ? "bg-[#1C2530] text-[#E6EDF3]"
                  : "text-[#919EAD] hover:text-[#E6EDF3]",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {outOfRangeCount > 0 && (
          <div className="rounded-md border border-[#E9B44C]/35 bg-[#E9B44C]/10 p-3 text-xs text-[#E9B44C] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {outOfRangeCount} timestamp(s) exceed the current video duration.
              Review and adjust them manually.
            </span>
          </div>
        )}

        {/* Desktop Resizable Split View (~65% Left / ~35% Right) */}
        <style>{`
          @media (min-width: 1024px) {
            [data-ws-left] { width: ${leftRatio}% !important; }
            [data-ws-right] { width: ${100 - leftRatio}% !important; }
          }
        `}</style>
        <div
          ref={splitContainerRef}
          className="lg:flex lg:items-start lg:w-full"
        >
          <div
            data-ws-left
            className={cn(
              "w-full min-w-0 space-y-5 lg:pr-3",
              mobileTab === "timestamps" && "hidden lg:block",
            )}
          >
            {/* Keep player mounted always on mobile/desktop so tab switching never reloads video */}
            <div className={cn(mobileTab === "notes" && "hidden lg:block")}>
              <YouTubePlayer
                ref={playerRef}
                youtubeVideoId={video.youtubeVideoId}
                videoDbId={video.id}
                initialPositionSeconds={
                  initialSeekParam > 0
                    ? initialSeekParam
                    : video.lastPositionSeconds
                }
                timestamps={timestamps}
                learningDayId={learningDayId}
                onTimeUpdate={(sec) => setCurrentTime(sec)}
                onAutoCompleteTimestamp={handleAutoComplete}
                onDurationDetected={async (dur) => {
                  if (video.durationSeconds === 0 && dur > 0) {
                    const res = await authFetch(`/api/videos/${video.id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ durationSeconds: dur }),
                    });
                    if (res.ok) {
                      const d = await res.json();
                      setVideo(d.video);
                    }
                  }
                }}
              />

              {/* Video Overview */}
              <div className="mt-4 space-y-2.5">
                <h1 className="text-xl font-semibold text-[#E6EDF3] leading-snug">
                  {video.displayTitle}
                </h1>
                {video.customTitle && (
                  <p className="text-xs text-[#6B7785]">
                    Original: {video.originalTitle}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#919EAD]">
                  <span>
                    {video.channelName ||
                      video.youtubeChannelName ||
                      "Unknown channel"}
                  </span>
                  {video.categoryName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor: video.categoryColor ?? "#36C98F",
                          }}
                        />
                        {video.categoryName}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatSecondsHMS(currentTime)} /{" "}
                    {formatSecondsHMS(video.durationSeconds)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <StatusLabel
                    status={
                      computedProgress >= 100
                        ? "completed"
                        : computedProgress > 0 || currentTime > 0
                          ? "in_progress"
                          : "not_started"
                    }
                  />
                </div>

                {video.tags.length > 0 && (
                  <p className="text-xs text-[#6B7785]">
                    {video.tags.map((t) => t.name).join(" · ")}
                  </p>
                )}

                <div className="flex items-center gap-3 pt-1 max-w-md">
                  <ProgressBar value={computedProgress} className="flex-1" />
                  <span className="text-xs font-mono text-[#E6EDF3] tabular-nums">
                    {computedProgress}%
                  </span>
                </div>
              </div>
            </div>

            {/* Notes Section (below player on desktop, own tab on mobile) */}
            <div
              className={cn(
                "space-y-3",
                mobileTab === "player" && "hidden lg:block",
              )}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#2A3441] pb-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNotesMode("video")}
                    className={cn(
                      "px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors",
                      notesMode === "video"
                        ? "bg-[#1C2530] text-[#E6EDF3]"
                        : "text-[#919EAD] hover:text-[#E6EDF3]",
                    )}
                  >
                    Video Notes
                  </button>
                  <button
                    type="button"
                    disabled={!activeTimestamp}
                    onClick={() => {
                      if (activeTimestamp) {
                        setNotesMode("timestamp");
                        void loadTimestampNote(activeTimestamp.id);
                      }
                    }}
                    className={cn(
                      "px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors disabled:opacity-40 disabled:pointer-events-none",
                      notesMode === "timestamp"
                        ? "bg-[#1C2530] text-[#E6EDF3]"
                        : "text-[#919EAD] hover:text-[#E6EDF3]",
                    )}
                  >
                    {activeTimestamp
                      ? `Timestamp: ${activeTimestamp.title.slice(0, 22)}`
                      : "Timestamp Notes"}
                  </button>
                </div>
              </div>

              {notesMode === "video" ? (
                <NotesEditor
                  endpoint={`/api/videos/${video.id}/notes`}
                  initialContent={videoNoteJson}
                  placeholder="Take structured notes for this video..."
                />
              ) : activeTimestamp ? (
                <NotesEditor
                  endpoint={`/api/timestamps/${activeTimestamp.id}/notes`}
                  initialContent={activeTsNoteJson}
                  placeholder={`Notes for "${activeTimestamp.title}"...`}
                />
              ) : (
                <p className="text-xs text-[#919EAD] py-4">
                  Select a timestamp note icon to take notes tied to that
                  specific timestamp.
                </p>
              )}
            </div>
          </div>

          {/* Desktop Resize Handle */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize workspace panels"
            onMouseDown={startResize}
            className="hidden lg:flex w-3 self-stretch items-center justify-center cursor-col-resize group shrink-0"
          >
            <span className="w-px h-full bg-[#2A3441] group-hover:bg-[#36C98F] transition-colors" />
          </div>

          {/* Right Panel: Independent Scrolling Timestamp Manager */}
          <aside
            data-ws-right
            className={cn(
              "w-full min-w-0 lg:pl-3 lg:sticky lg:top-6 lg:h-[calc(100vh-3.5rem)] flex flex-col",
              mobileTab !== "timestamps" && "hidden lg:flex",
            )}
          >
            <TimestampManager
              videoId={video.id}
              videoDurationSeconds={video.durationSeconds}
              timestamps={timestamps}
              activeTimestampId={activeTimestampId}
              learningDayId={learningDayId}
              getCurrentPlayerTime={() =>
                playerRef.current?.getCurrentTime() ?? Math.floor(currentTime)
              }
              onSelectSeek={handleSelectSeek}
              onOpenTimestampNotes={handleOpenTimestampNotes}
              onChange={setTimestamps}
            />
          </aside>
        </div>
      </div>

      <EditVideoModal
        open={editOpen}
        onOpenChange={setEditOpen}
        video={video}
        channels={channels}
        categories={categories}
        tags={tags}
        onTagCreated={(tag) => setTags((prev) => [...prev, tag])}
        onUpdated={(v) => {
          setVideo(v);
          void loadWorkspace();
        }}
      />

      <RefreshMetadataModal
        open={refreshOpen}
        onOpenChange={setRefreshOpen}
        video={video}
        onApplied={(v, oor) => {
          setVideo(v);
          if (oor > 0) {
            toast.warning(`${oor} timestamp(s) marked Out of Range.`);
          } else {
            toast.success("Selected metadata applied.");
          }
          void loadWorkspace();
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete video permanently?"
        description={`Deleting "${video.displayTitle}" will permanently remove this video, its custom title, all timestamps, Video Notes, Timestamp Notes, and progress. Existing Learning Schedules keep their snapshots marked Source Deleted.`}
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </AppShell>
  );
}
