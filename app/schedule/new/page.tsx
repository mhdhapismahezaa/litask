"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, ArrowRight, AlertTriangle, Check } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import {
  classifyTargetDuration,
  formatDurationCompact,
  formatSecondsHMS,
} from "@/src/lib/domain";
import type {
  LearningDayItem,
  TimestampItem,
  VideoItem,
} from "@/src/lib/types";
import {
  Button,
  ClassificationLabel,
  Input,
  Label,
} from "@/src/components/ui/primitives";
import { ConfirmDialog } from "@/src/components/confirm-dialog";
import { cn } from "@/lib/utils";

const STEPS = [
  "Schedule Information",
  "Select Video",
  "Select Timestamps",
  "Learning Target",
  "Review & Create",
];

const TARGET_PRESETS = [60, 120, 180, 240, 360, 480, 600, 780];

export default function NewSchedulePage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="py-12 text-center text-sm text-[#919EAD]">
            Loading wizard...
          </div>
        </AppShell>
      }
    >
      <NewScheduleWizard />
    </Suspense>
  );
}

function NewScheduleWizard() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [step, setStep] = useState(0);
  const [existingDays, setExistingDays] = useState<LearningDayItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [videoTimestamps, setVideoTimestamps] = useState<TimestampItem[]>([]);
  const [loadingTs, setLoadingTs] = useState(false);

  const [scheduleDate, setScheduleDate] = useState(
    searchParams.get("date") || format(new Date(), "yyyy-MM-dd"),
  );
  const [dayNumber, setDayNumber] = useState("");
  const [selectedVideoId, setSelectedVideoId] = useState("");
  const [selectedTsIds, setSelectedTsIds] = useState<string[]>([]);
  const [targetMinutes, setTargetMinutes] = useState(120);
  const [submitting, setSubmitting] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      try {
        const [sRes, vRes] = await Promise.all([
          authFetch("/api/schedules"),
          authFetch("/api/videos"),
        ]);
        if (sRes.ok) {
          const sd = await sRes.json();
          const list: LearningDayItem[] = sd.learningDays ?? [];
          setExistingDays(list);
          const maxDay = list.reduce((m, d) => Math.max(m, d.dayNumber), 0);
          setDayNumber(String(maxDay + 1));
        }
        if (vRes.ok) {
          const vd = await vRes.json();
          setVideos(vd.videos ?? []);
        }
      } catch {
        toast.error("Failed to load scheduling data.");
      }
    })();
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      if (!selectedVideoId) {
        setVideoTimestamps([]);
        return;
      }
      setLoadingTs(true);
      try {
        const res = await authFetch(`/api/videos/${selectedVideoId}`);
        if (!cancelled && res.ok) {
          const data = await res.json();
          setVideoTimestamps(data.timestamps ?? []);
        }
      } catch {
        if (!cancelled) toast.error("Failed to load video timestamps.");
      } finally {
        if (!cancelled) setLoadingTs(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedVideoId]);

  const dateConflict = useMemo(
    () => existingDays.find((d) => d.scheduleDate === scheduleDate) ?? null,
    [existingDays, scheduleDate],
  );

  const selectedVideo = useMemo(
    () => videos.find((v) => v.id === selectedVideoId) ?? null,
    [videos, selectedVideoId],
  );

  const selectedTimestamps = useMemo(
    () => videoTimestamps.filter((t) => selectedTsIds.includes(t.id)),
    [videoTimestamps, selectedTsIds],
  );

  const selectedContentSeconds = useMemo(
    () =>
      selectedTimestamps.reduce(
        (acc, t) => acc + Math.max(0, t.endSeconds - t.startSeconds),
        0,
      ),
    [selectedTimestamps],
  );

  const targetBand = classifyTargetDuration(targetMinutes);
  const exceedsTarget = selectedContentSeconds > targetMinutes * 60;

  const isDirty = Boolean(selectedVideoId || selectedTsIds.length > 0);

  const canAdvance = () => {
    if (step === 0) return Boolean(scheduleDate && !dateConflict);
    if (step === 1) return Boolean(selectedVideoId);
    if (step === 2) return selectedTsIds.length > 0;
    if (step === 3) return targetMinutes >= 15;
    return true;
  };

  const handleCreate = async () => {
    setSubmitting(true);
    try {
      const res = await authFetch("/api/schedules", {
        method: "POST",
        body: JSON.stringify({
          scheduleDate,
          dayNumber: dayNumber ? Number(dayNumber) : undefined,
          videoId: selectedVideoId,
          timestampIds: selectedTsIds,
          targetMinutes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Could not create schedule.");
        return;
      }
      toast.success("Learning Day created.");
      router.replace(`/schedule/${data.learningDay.id}`);
    } catch {
      toast.error("Failed to create Learning Day.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() =>
              isDirty ? setDiscardOpen(true) : router.push("/schedule")
            }
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#919EAD] hover:text-[#E6EDF3] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Schedule
          </button>
          <span className="text-xs font-mono text-[#919EAD] tabular-nums">
            Step {step + 1} / {STEPS.length}
          </span>
        </div>

        {/* Stepper */}
        <ol className="flex flex-wrap items-center gap-2 text-xs">
          {STEPS.map((label, idx) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => {
                  if (idx <= step || canAdvance()) setStep(idx);
                }}
                className={cn(
                  "px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap",
                  idx === step
                    ? "border-[#36C98F] bg-[#36C98F]/10 text-[#E6EDF3] font-medium"
                    : idx < step
                      ? "border-[#2A3441] bg-[#151B23] text-[#36C98F]"
                      : "border-[#2A3441] bg-transparent text-[#6B7785]",
                )}
              >
                {idx + 1}. {label}
              </button>
            </li>
          ))}
        </ol>

        <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-6 space-y-5">
          {step === 0 && (
            <div className="space-y-4">
              <h1 className="text-base font-semibold text-[#E6EDF3]">
                Schedule Information
              </h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="sched-date">Calendar Date</Label>
                  <Input
                    id="sched-date"
                    type="date"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="font-mono"
                  />
                </div>
                <div>
                  <Label htmlFor="sched-daynum">Learning Day Number</Label>
                  <Input
                    id="sched-daynum"
                    type="number"
                    min={1}
                    value={dayNumber}
                    onChange={(e) => setDayNumber(e.target.value)}
                    className="font-mono"
                  />
                </div>
              </div>

              {dateConflict && (
                <div
                  role="alert"
                  className="rounded-md border border-[#F06C75]/35 bg-[#F06C75]/10 p-3 text-xs text-[#F06C75] space-y-1"
                >
                  <p className="font-medium flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Date already scheduled
                  </p>
                  <p className="text-[#E6EDF3]">
                    Day {dateConflict.dayNumber}:{" "}
                    {dateConflict.videoTitleSnapshot}. Choose another date to
                    continue.
                  </p>
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-base font-semibold text-[#E6EDF3]">
                  Select One Video
                </h1>
                <p className="text-xs text-[#919EAD] mt-1">
                  Each Learning Day focuses on timestamps from a single video.
                </p>
              </div>
              {videos.length === 0 ? (
                <p className="text-sm text-[#919EAD] py-6">
                  No videos in your Library yet.{" "}
                  <Link
                    href="/library"
                    className="text-[#36C98F] hover:underline"
                  >
                    Add a video first
                  </Link>
                  .
                </p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {videos.map((v) => {
                    const selected = v.id === selectedVideoId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          if (v.id !== selectedVideoId) {
                            setSelectedVideoId(v.id);
                            setSelectedTsIds([]);
                          }
                        }}
                        className={cn(
                          "w-full p-3 rounded-md border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors",
                          selected
                            ? "border-[#36C98F] bg-[#1C2530]"
                            : "border-[#2A3441] bg-[#0D1117] hover:border-[#3B4859]",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#E6EDF3] truncate">
                            {v.displayTitle}
                          </p>
                          <p className="text-xs text-[#919EAD] mt-0.5 tabular-nums">
                            {v.channelName || v.youtubeChannelName || "Unknown"}{" "}
                            · {v.timestampCount} timestamps
                          </p>
                        </div>
                        {selected && (
                          <Check className="h-4 w-4 text-[#36C98F] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="text-base font-semibold text-[#E6EDF3]">
                    Select Timestamps
                  </h1>
                  <p className="text-xs text-[#919EAD] mt-0.5">
                    Selected content:{" "}
                    <span className="font-mono text-[#E6EDF3]">
                      {formatDurationCompact(selectedContentSeconds)}
                    </span>
                  </p>
                </div>
                {videoTimestamps.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (selectedTsIds.length === videoTimestamps.length)
                        setSelectedTsIds([]);
                      else setSelectedTsIds(videoTimestamps.map((t) => t.id));
                    }}
                  >
                    {selectedTsIds.length === videoTimestamps.length
                      ? "Clear all"
                      : "Select all"}
                  </Button>
                )}
              </div>

              {loadingTs ? (
                <p className="text-xs text-[#919EAD] py-6">
                  Loading timestamps...
                </p>
              ) : videoTimestamps.length === 0 ? (
                <p className="text-xs text-[#E9B44C] py-6">
                  This video has no timestamps yet.{" "}
                  <Link
                    href={`/library/${selectedVideoId}`}
                    className="underline text-[#36C98F]"
                  >
                    Add timestamps in Workspace
                  </Link>
                  .
                </p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {videoTimestamps.map((ts) => {
                    const checked = selectedTsIds.includes(ts.id);
                    const dur = Math.max(0, ts.endSeconds - ts.startSeconds);
                    return (
                      <label
                        key={ts.id}
                        className={cn(
                          "flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors",
                          checked
                            ? "border-[#36C98F] bg-[#1C2530]"
                            : "border-[#2A3441] bg-[#0D1117]",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedTsIds((prev) =>
                              prev.includes(ts.id)
                                ? prev.filter((id) => id !== ts.id)
                                : [...prev, ts.id],
                            )
                          }
                          className="mt-1 accent-[#36C98F]"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#E6EDF3]">
                            {ts.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#919EAD] mt-0.5 font-mono tabular-nums">
                            <span>
                              {formatSecondsHMS(ts.startSeconds)} –{" "}
                              {formatSecondsHMS(ts.endSeconds)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDurationCompact(dur)}</span>
                            <span aria-hidden="true">·</span>
                            <ClassificationLabel
                              classification={ts.classification}
                            />
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h1 className="text-base font-semibold text-[#E6EDF3]">
                Learning Target
              </h1>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TARGET_PRESETS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setTargetMinutes(mins)}
                    className={cn(
                      "h-9 rounded-md border text-xs font-mono cursor-pointer transition-colors",
                      targetMinutes === mins
                        ? "border-[#36C98F] bg-[#36C98F]/15 text-[#E6EDF3]"
                        : "border-[#2A3441] bg-[#0D1117] text-[#919EAD] hover:text-[#E6EDF3]",
                    )}
                  >
                    {mins / 60}h
                  </button>
                ))}
              </div>

              <div>
                <Label htmlFor="custom-target">Custom Target (minutes)</Label>
                <Input
                  id="custom-target"
                  type="number"
                  min={15}
                  max={1440}
                  value={targetMinutes}
                  onChange={(e) =>
                    setTargetMinutes(Math.max(15, Number(e.target.value) || 15))
                  }
                  className="font-mono max-w-[200px]"
                />
              </div>

              <div className="rounded-md border border-[#2A3441] bg-[#0D1117] p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#919EAD]">Target Category</span>
                  <span
                    className={
                      targetBand.severity === "warning"
                        ? "text-[#E9B44C] font-medium"
                        : "text-[#36C98F] font-medium"
                    }
                  >
                    {targetBand.label}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#919EAD]">Target Duration</span>
                  <span className="font-mono text-[#E6EDF3]">
                    {formatDurationCompact(targetMinutes * 60)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#919EAD]">
                    Selected Content Duration
                  </span>
                  <span className="font-mono text-[#E6EDF3]">
                    {formatDurationCompact(selectedContentSeconds)}
                  </span>
                </div>
              </div>

              {exceedsTarget && (
                <div className="rounded-md border border-[#E9B44C]/35 bg-[#E9B44C]/10 p-3 text-xs text-[#E9B44C] flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Selected content duration exceeds your study target.
                    Timestamps will not be removed automatically.
                  </span>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h1 className="text-base font-semibold text-[#E6EDF3]">
                Review &amp; Create
              </h1>
              <div className="rounded-md border border-[#2A3441] bg-[#0D1117] p-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-[#919EAD]">Date</span>
                  <span className="font-mono text-[#E6EDF3]">
                    {scheduleDate} · Day {dayNumber || "—"}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#919EAD]">Video</span>
                  <span className="text-[#E6EDF3] font-medium text-right truncate max-w-xs">
                    {selectedVideo?.displayTitle}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#919EAD]">Selected Timestamps</span>
                  <span className="font-mono text-[#E6EDF3]">
                    {selectedTsIds.length}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#919EAD]">Target Duration</span>
                  <span className="font-mono text-[#E6EDF3]">
                    {formatDurationCompact(targetMinutes * 60)} (
                    {targetBand.label})
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#919EAD]">
                    Selected Content Duration
                  </span>
                  <span
                    className={cn(
                      "font-mono",
                      exceedsTarget ? "text-[#E9B44C]" : "text-[#36C98F]",
                    )}
                  >
                    {formatDurationCompact(selectedContentSeconds)}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-[#2A3441]">
            <Button
              variant="outline"
              size="sm"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous
            </Button>

            {step < STEPS.length - 1 ? (
              <Button
                variant="primary"
                size="sm"
                disabled={!canAdvance()}
                onClick={() =>
                  setStep((s) => Math.min(STEPS.length - 1, s + 1))
                }
              >
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                disabled={submitting || !canAdvance()}
                onClick={handleCreate}
              >
                {submitting ? "Creating..." : "Create Learning Day"}
              </Button>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard unsaved schedule?"
        description="Your selected video, timestamps, and target changes will be lost."
        confirmLabel="Discard Changes"
        cancelLabel="Keep Editing"
        onConfirm={() => router.push("/schedule")}
      />
    </AppShell>
  );
}
