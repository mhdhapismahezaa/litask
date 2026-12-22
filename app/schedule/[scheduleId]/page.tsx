"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Play,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import {
  classifyTargetDuration,
  formatDurationCompact,
  formatSecondsHMS,
  type TimestampStatus,
} from "@/src/lib/domain";
import type {
  LearningDayItem,
  LearningDayTimestampItem,
} from "@/src/lib/types";
import {
  Button,
  buttonVariants,
  ClassificationLabel,
  Input,
  Label,
  ProgressBar,
  Skeleton,
  StatusLabel,
} from "@/src/components/ui/primitives";
import { ConfirmDialog } from "@/src/components/confirm-dialog";
import { cn } from "@/lib/utils";

export default function ScheduleDetailPage() {
  const { scheduleId } = useParams<{ scheduleId: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [day, setDay] = useState<LearningDayItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editDayNumber, setEditDayNumber] = useState("");
  const [editTargetMins, setEditTargetMins] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  const loadDay = useCallback(async () => {
    if (!user || !scheduleId) return;
    setLoading(true);
    try {
      const res = await authFetch(`/api/schedules/${scheduleId}`);
      if (res.status === 404 || res.status === 400) {
        setNotFound(true);
        return;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      setDay(data.learningDay);
      setEditDayNumber(String(data.learningDay.dayNumber));
      setEditTargetMins(String(data.learningDay.targetMinutes));
    } catch {
      toast.error("Failed to load Learning Day.");
    } finally {
      setLoading(false);
    }
  }, [user, scheduleId]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadDay();
    });
    return () => cancelAnimationFrame(id);
  }, [loadDay]);

  const toggleItemStatus = async (item: LearningDayTimestampItem) => {
    if (!day) return;
    const next: TimestampStatus =
      item.status === "not_started"
        ? "in_progress"
        : item.status === "in_progress"
          ? "completed"
          : "not_started";

    try {
      const res = await authFetch(
        `/api/schedules/${day.id}/timestamps/${item.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: next }),
        },
      );
      if (!res.ok) throw new Error();
      await loadDay();
    } catch {
      toast.error("Failed to update item status.");
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!day) return;
    setSavingMeta(true);
    try {
      const res = await authFetch(`/api/schedules/${day.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          dayNumber: Number(editDayNumber) || day.dayNumber,
          targetMinutes: Number(editTargetMins) || day.targetMinutes,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Schedule updated.");
      await loadDay();
    } catch {
      toast.error("Failed to update schedule.");
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDelete = async () => {
    if (!day) return;
    setDeleting(true);
    try {
      const res = await authFetch(`/api/schedules/${day.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      toast.success("Learning Day deleted.");
      router.replace("/schedule");
    } catch {
      toast.error("Failed to delete Learning Day.");
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <Skeleton className="h-64 w-full" />
      </AppShell>
    );
  }

  if (notFound || !day) {
    return (
      <AppShell>
        <div className="py-16 text-center space-y-3">
          <h1 className="text-lg font-semibold text-[#E6EDF3]">
            Learning Day not found
          </h1>
          <Link
            href="/schedule"
            className={buttonVariants({ variant: "secondary", size: "sm" })}
          >
            Back to Schedule
          </Link>
        </div>
      </AppShell>
    );
  }

  const exceeds = day.selectedDurationSeconds > day.targetMinutes * 60;
  const band = classifyTargetDuration(day.targetMinutes);

  return (
    <AppShell>
      <div className="max-w-4xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/schedule"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#919EAD] hover:text-[#E6EDF3]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Learning Schedule
          </Link>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Day
          </Button>
        </div>

        <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#919EAD]">
            <span className="font-mono font-semibold text-[#E6EDF3]">
              Day {day.dayNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{day.scheduleDate}</span>
            <span aria-hidden="true">·</span>
            <StatusLabel status={day.status} />
            {day.isSourceDeleted && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#F06C75] font-medium">
                  Source Deleted
                </span>
              </>
            )}
          </div>

          <h1 className="text-xl font-semibold text-[#E6EDF3] leading-snug">
            {day.videoTitleSnapshot}
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#919EAD] tabular-nums">
            <span>{day.channelNameSnapshot || "Unknown channel"}</span>
            <span aria-hidden="true">·</span>
            <span>
              Target: {formatDurationCompact(day.targetMinutes * 60)} (
              {band.label})
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Selected content:{" "}
              {formatDurationCompact(day.selectedDurationSeconds)}
            </span>
          </div>

          {exceeds && (
            <div className="rounded-md border border-[#E9B44C]/35 bg-[#E9B44C]/10 p-3 text-xs text-[#E9B44C] flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Selected content duration exceeds your target duration.
              </span>
            </div>
          )}

          {day.isSourceDeleted && (
            <div className="rounded-md border border-[#F06C75]/35 bg-[#F06C75]/10 p-3 text-xs text-[#F06C75]">
              Source video was deleted from your Library. Historical snapshot
              and progress remain preserved, and playback actions are disabled.
            </div>
          )}

          <div className="flex items-center gap-3 max-w-md pt-1">
            <ProgressBar
              value={day.progressPercent}
              tone={exceeds ? "warning" : "accent"}
              className="flex-1"
            />
            <span className="font-mono text-xs text-[#E6EDF3] tabular-nums">
              {day.progressPercent}%
            </span>
          </div>

          {!day.isSourceDeleted && day.videoId && (
            <div className="pt-2">
              <Link
                href={`/library/${day.videoId}?dayId=${day.id}`}
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Open Learning Session
              </Link>
            </div>
          )}
        </div>

        {/* Selected Timestamps Snapshot List */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-[#E6EDF3]">
            Scheduled Timestamps ({day.timestamps?.length ?? 0})
          </h2>
          <div className="space-y-2.5">
            {(day.timestamps ?? []).map((item) => {
              const Icon =
                item.status === "completed"
                  ? CheckCircle2
                  : item.status === "in_progress"
                    ? Clock
                    : Circle;
              const canPlay = !day.isSourceDeleted && day.videoId;
              return (
                <div
                  key={item.id}
                  className="rounded-md border border-[#2A3441] bg-[#151B23] p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleItemStatus(item)}
                      aria-label={`Toggle status for ${item.titleSnapshot}`}
                      className={cn(
                        "mt-0.5 shrink-0 cursor-pointer",
                        item.status === "completed"
                          ? "text-[#36C98F]"
                          : item.status === "in_progress"
                            ? "text-[#E9B44C]"
                            : "text-[#6B7785] hover:text-[#919EAD]",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#E6EDF3] truncate">
                        {item.titleSnapshot}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#919EAD] mt-0.5 font-mono tabular-nums">
                        <span>
                          {formatSecondsHMS(item.startSecondsSnapshot)} –{" "}
                          {formatSecondsHMS(item.endSecondsSnapshot)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <ClassificationLabel
                          classification={item.classificationSnapshot}
                        />
                      </div>
                    </div>
                  </div>

                  {canPlay ? (
                    <Link
                      href={`/library/${day.videoId}?dayId=${day.id}&t=${item.startSecondsSnapshot}&ts=${item.timestampId ?? ""}`}
                      className={buttonVariants({
                        variant: "secondary",
                        size: "sm",
                      })}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Play
                    </Link>
                  ) : (
                    <Button variant="outline" size="sm" disabled>
                      Unavailable
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Manual Day Number & Target Edit */}
        <form
          onSubmit={handleSaveMeta}
          className="rounded-lg border border-[#2A3441] bg-[#151B23] p-5 flex flex-wrap items-end gap-4"
        >
          <div>
            <Label htmlFor="edit-daynum">Learning Day Number</Label>
            <Input
              id="edit-daynum"
              type="number"
              min={1}
              value={editDayNumber}
              onChange={(e) => setEditDayNumber(e.target.value)}
              className="w-28 font-mono"
            />
          </div>
          <div>
            <Label htmlFor="edit-target">Target (minutes)</Label>
            <Input
              id="edit-target"
              type="number"
              min={15}
              max={1440}
              value={editTargetMins}
              onChange={(e) => setEditTargetMins(e.target.value)}
              className="w-36 font-mono"
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            disabled={savingMeta}
          >
            {savingMeta ? "Saving..." : "Update Schedule"}
          </Button>
        </form>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete Learning Day?"
        description="This removes this scheduled day and its timestamp plan from your calendar."
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </AppShell>
  );
}
