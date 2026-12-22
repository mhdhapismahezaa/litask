"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import {
  Plus,
  Calendar as CalendarIcon,
  ListChecks,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { formatDurationCompact } from "@/src/lib/domain";
import type { LearningDayItem } from "@/src/lib/types";
import {
  Button,
  buttonVariants,
  EmptyState,
  ProgressBar,
  Skeleton,
  StatusLabel,
} from "@/src/components/ui/primitives";
import { cn } from "@/lib/utils";

export default function SchedulePage() {
  const { user } = useAuth();
  const [view, setView] = useState<"days" | "calendar">("days");
  const [days, setDays] = useState<LearningDayItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthCursor, setMonthCursor] = useState(() => new Date());

  const loadSchedule = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await authFetch("/api/schedules");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setDays(data.learningDays ?? []);
    } catch {
      toast.error("Failed to load learning schedule.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadSchedule();
    });
    return () => cancelAnimationFrame(id);
  }, [loadSchedule]);

  const byDate = useMemo(() => {
    const map = new Map<string, LearningDayItem>();
    for (const d of days) map.set(d.scheduleDate, d);
    return map;
  }, [days]);

  const calendarCells = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthCursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(monthCursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [monthCursor]);

  const todayStr = format(new Date(), "yyyy-MM-dd");

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Schedule view"
            className="inline-flex items-center rounded-md border border-[#2A3441] bg-[#151B23] p-0.5"
          >
            <button
              type="button"
              onClick={() => setView("days")}
              className={cn(
                "h-8 px-3 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer",
                view === "days"
                  ? "bg-[#1C2530] text-[#E6EDF3]"
                  : "text-[#919EAD] hover:text-[#E6EDF3]",
              )}
            >
              <ListChecks className="h-3.5 w-3.5" />
              Learning Days
            </button>
            <button
              type="button"
              onClick={() => setView("calendar")}
              className={cn(
                "h-8 px-3 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer",
                view === "calendar"
                  ? "bg-[#1C2530] text-[#E6EDF3]"
                  : "text-[#919EAD] hover:text-[#E6EDF3]",
              )}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              Calendar
            </button>
          </div>

          <Link
            href="/schedule/new"
            className={buttonVariants({ variant: "primary", size: "sm" })}
          >
            <Plus className="h-3.5 w-3.5" />
            New Learning Day
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : view === "days" ? (
          days.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon className="h-6 w-6" />}
              title="No learning days scheduled"
              description="Create a Learning Day by choosing a date, one video, specific timestamps, and a target duration."
            />
          ) : (
            <div className="space-y-3">
              {days.map((day) => {
                const exceeds =
                  day.selectedDurationSeconds > day.targetMinutes * 60;
                return (
                  <Link
                    key={day.id}
                    href={`/schedule/${day.id}`}
                    className="block rounded-lg border border-[#2A3441] bg-[#151B23] p-5 hover:border-[#3B4859] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#36C98F]"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#919EAD]">
                          <span className="font-mono font-semibold text-[#E6EDF3] tabular-nums">
                            Day {day.dayNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {day.scheduleDate}
                          </span>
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
                        <h2 className="text-base font-semibold text-[#E6EDF3] truncate">
                          {day.videoTitleSnapshot}
                        </h2>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#919EAD] tabular-nums">
                          <span>{day.timestampCount} timestamps</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Target:{" "}
                            {formatDurationCompact(day.targetMinutes * 60)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            Selected:{" "}
                            {formatDurationCompact(day.selectedDurationSeconds)}
                          </span>
                          {exceeds && (
                            <span className="inline-flex items-center gap-1 text-[#E9B44C] font-medium">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Exceeds target
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="w-full md:w-44 shrink-0 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#919EAD]">
                            Weighted progress
                          </span>
                          <span className="font-mono text-[#E6EDF3] tabular-nums">
                            {day.progressPercent}%
                          </span>
                        </div>
                        <ProgressBar
                          value={day.progressPercent}
                          tone={exceeds ? "warning" : "accent"}
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )
        ) : (
          <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#E6EDF3]">
                {format(monthCursor, "MMMM yyyy")}
              </h2>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Previous month"
                  onClick={() => setMonthCursor((m) => subMonths(m, 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setMonthCursor(new Date())}
                >
                  Today
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Next month"
                  onClick={() => setMonthCursor((m) => addMonths(m, 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#919EAD]">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell) => {
                const key = format(cell, "yyyy-MM-dd");
                const entry = byDate.get(key);
                const inMonth = isSameMonth(cell, monthCursor);
                const isToday = key === todayStr;

                return (
                  <div
                    key={key}
                    className={cn(
                      "min-h-[78px] rounded-md border p-2 flex flex-col justify-between transition-colors",
                      inMonth
                        ? "border-[#2A3441] bg-[#0D1117]"
                        : "border-[#2A3441]/40 bg-[#0D1117]/40 opacity-50",
                      isToday && "border-[#36C98F]/60",
                    )}
                  >
                    <span
                      className={cn(
                        "text-[11px] font-mono tabular-nums",
                        isToday
                          ? "text-[#36C98F] font-semibold"
                          : "text-[#919EAD]",
                      )}
                    >
                      {format(cell, "d")}
                    </span>

                    {entry ? (
                      <Link
                        href={`/schedule/${entry.id}`}
                        className="mt-1 rounded bg-[#1C2530] hover:bg-[#24303E] p-1.5 text-left transition-colors"
                      >
                        <p className="text-[10px] font-mono text-[#36C98F] tabular-nums">
                          Day {entry.dayNumber} · {entry.progressPercent}%
                        </p>
                        <p className="text-[11px] text-[#E6EDF3] truncate mt-0.5">
                          {entry.videoTitleSnapshot}
                        </p>
                      </Link>
                    ) : (
                      <Link
                        href={`/schedule/new?date=${key}`}
                        aria-label={`Schedule ${key}`}
                        className="mt-auto text-[10px] text-transparent hover:text-[#6B7785] transition-colors"
                      >
                        + Add
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
