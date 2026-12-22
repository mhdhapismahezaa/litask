"use client";

import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { formatDurationCompact } from "@/src/lib/domain";
import type { DailyActivityPoint } from "@/src/lib/types";
import { cn } from "@/lib/utils";

export function ActivityBarChart({
  series7d,
  series30d,
  series12m,
}: {
  series7d: DailyActivityPoint[];
  series30d: DailyActivityPoint[];
  series12m: DailyActivityPoint[];
}) {
  const [period, setPeriod] = useState<"7d" | "30d" | "12m">("7d");
  const [selectedPoint, setSelectedPoint] = useState<DailyActivityPoint | null>(
    null,
  );

  const data = useMemo(() => {
    const source =
      period === "7d" ? series7d : period === "30d" ? series30d : series12m;
    return source.map((pt) => ({
      ...pt,
      label: period === "12m" ? pt.date.slice(5) : pt.date.slice(5),
    }));
  }, [period, series7d, series30d, series12m]);

  return (
    <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="text-sm font-semibold text-[#E6EDF3]">Learning Time</h3>
        <div
          role="group"
          aria-label="Activity period"
          className="inline-flex items-center rounded-md border border-[#2A3441] bg-[#0D1117] p-0.5"
        >
          {(
            [
              { id: "7d", label: "7D" },
              { id: "30d", label: "30D" },
              { id: "12m", label: "12M" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className={cn(
                "px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap",
                period === opt.id
                  ? "bg-[#1C2530] text-[#E6EDF3]"
                  : "text-[#919EAD] hover:text-[#E6EDF3]",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="h-56 w-full" aria-label="Learning time bar chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
            onClick={(state) => {
              const payload = (
                state as {
                  activePayload?: Array<{ payload: DailyActivityPoint }>;
                }
              )?.activePayload?.[0]?.payload;
              if (payload) setSelectedPoint(payload);
            }}
          >
            <CartesianGrid
              stroke="#2A3441"
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fill: "#919EAD", fontSize: 11 }}
              axisLine={{ stroke: "#2A3441" }}
              tickLine={false}
              interval={period === "30d" ? 4 : 0}
            />
            <YAxis
              tick={{ fill: "#919EAD", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              unit="m"
            />
            <Tooltip
              cursor={{ fill: "#1C2530", opacity: 0.6 }}
              contentStyle={{
                background: "#1C2530",
                border: "1px solid #2A3441",
                borderRadius: 6,
                fontSize: 12,
                color: "#E6EDF3",
              }}
              formatter={(value) => [`${value} min`, "Active Playback"]}
              labelFormatter={(_label, payload) =>
                payload?.[0]?.payload?.date ?? ""
              }
            />
            <Bar
              dataKey="watchedMinutes"
              fill="#36C98F"
              radius={[3, 3, 0, 0]}
              maxBarSize={32}
              className="cursor-pointer"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <ActivityDetailDialog
        point={selectedPoint}
        onClose={() => setSelectedPoint(null)}
      />
    </div>
  );
}

export function ActivityHeatmap({
  points,
  title = "Activity Heatmap",
  subtitle,
}: {
  points: DailyActivityPoint[];
  title?: string;
  subtitle?: string;
}) {
  const [selectedPoint, setSelectedPoint] = useState<DailyActivityPoint | null>(
    null,
  );

  const maxSeconds = useMemo(
    () => Math.max(60, ...points.map((p) => p.watchedSeconds)),
    [points],
  );

  // Organize into columns of 7 days (weeks)
  const weeks = useMemo(() => {
    const cols: DailyActivityPoint[][] = [];
    for (let i = 0; i < points.length; i += 7) {
      cols.push(points.slice(i, i + 7));
    }
    return cols;
  }, [points]);

  const getCellColor = (seconds: number) => {
    if (seconds <= 0) return "#1C2530";
    const ratio = seconds / maxSeconds;
    if (ratio < 0.25) return "#184A39";
    if (ratio < 0.5) return "#227254";
    if (ratio < 0.75) return "#2BA073";
    return "#36C98F";
  };

  return (
    <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#E6EDF3]">{title}</h3>
          {subtitle && (
            <p className="text-xs text-[#919EAD] mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[#919EAD]">
          <span>Less</span>
          {["#1C2530", "#184A39", "#227254", "#2BA073", "#36C98F"].map((c) => (
            <span
              key={c}
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ backgroundColor: c }}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="flex gap-1 min-w-fit" role="grid" aria-label={title}>
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1" role="row">
              {week.map((day) => (
                <button
                  key={day.date}
                  type="button"
                  role="gridcell"
                  onClick={() => setSelectedPoint(day)}
                  title={`${day.date} · ${formatDurationCompact(day.watchedSeconds)} · ${day.completedTimestamps} completed timestamps`}
                  aria-label={`${day.date}: ${formatDurationCompact(day.watchedSeconds)}, ${day.completedTimestamps} completed timestamps`}
                  className="h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-[2px] transition-opacity hover:opacity-80 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E6EDF3]"
                  style={{ backgroundColor: getCellColor(day.watchedSeconds) }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <ActivityDetailDialog
        point={selectedPoint}
        onClose={() => setSelectedPoint(null)}
      />
    </div>
  );
}

function ActivityDetailDialog({
  point,
  onClose,
}: {
  point: DailyActivityPoint | null;
  onClose: () => void;
}) {
  return (
    <Dialog.Root open={Boolean(point)} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/65" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#2A3441] bg-[#151B23] p-5 focus:outline-none">
          <div className="flex items-center justify-between mb-3">
            <Dialog.Title className="text-sm font-semibold text-[#E6EDF3] font-mono tabular-nums">
              {point?.date}
            </Dialog.Title>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail"
              className="h-7 w-7 rounded flex items-center justify-center text-[#919EAD] hover:text-[#E6EDF3] hover:bg-[#1C2530] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {point && (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between border-b border-[#2A3441] pb-2">
                <span className="text-[#919EAD]">Active Playback</span>
                <span className="font-mono font-medium text-[#E6EDF3] tabular-nums">
                  {formatDurationCompact(point.watchedSeconds)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#919EAD]">Completed Timestamps</span>
                <span className="font-mono font-medium text-[#36C98F] tabular-nums">
                  {point.completedTimestamps}
                </span>
              </div>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
