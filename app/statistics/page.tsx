"use client";

import React, { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from "recharts";
import { AppShell } from "@/src/components/app-shell";
import { useAuth } from "@/src/components/auth-provider";
import { authFetch } from "@/src/lib/supabase";
import { formatDurationCompact } from "@/src/lib/domain";
import type { DailyActivityPoint } from "@/src/lib/types";
import { Skeleton, Button } from "@/src/components/ui/primitives";
import {
  ActivityBarChart,
  ActivityHeatmap,
} from "@/src/components/activity-charts";

interface StatisticsPayload {
  totals: {
    totalLearningSeconds: number;
    totalLearningDays: number;
    completedTimestamps: number;
    totalTimestamps: number;
    savedVideos: number;
  };
  activity: {
    heatmapYear: DailyActivityPoint[];
    series7d: DailyActivityPoint[];
    series30d: DailyActivityPoint[];
    series12m: DailyActivityPoint[];
  };
  categoryDistribution: Array<{ name: string; color: string; count: number }>;
  videoProgress: {
    not_started: number;
    in_progress: number;
    completed: number;
  };
}

export default function StatisticsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<StatisticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const today = format(new Date(), "yyyy-MM-dd");
      const res = await authFetch(`/api/statistics?today=${today}`);
      if (!res.ok) throw new Error();
      setData((await res.json()) as StatisticsPayload);
    } catch {
      setError("Unable to load statistics.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void load();
    });
    return () => cancelAnimationFrame(id);
  }, [load]);

  const progressChartData = data
    ? [
        {
          name: "Not Started",
          count: data.videoProgress.not_started,
          fill: "#6B7785",
        },
        {
          name: "In Progress",
          count: data.videoProgress.in_progress,
          fill: "#E9B44C",
        },
        {
          name: "Completed",
          count: data.videoProgress.completed,
          fill: "#36C98F",
        },
      ]
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        {error && (
          <div className="rounded-lg border border-[#F06C75]/35 bg-[#F06C75]/10 p-4 flex items-center justify-between text-sm text-[#F06C75]">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={load}>
              Retry
            </Button>
          </div>
        )}

        {/* Totals */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4">
              <p className="text-xs text-[#919EAD]">Total Learning Time</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#E6EDF3] tabular-nums">
                {formatDurationCompact(data?.totals.totalLearningSeconds ?? 0)}
              </p>
            </div>
            <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4">
              <p className="text-xs text-[#919EAD]">Total Learning Days</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#E6EDF3] tabular-nums">
                {data?.totals.totalLearningDays ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4">
              <p className="text-xs text-[#919EAD]">Completed Timestamps</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#36C98F] tabular-nums">
                {data?.totals.completedTimestamps ?? 0}
                <span className="text-sm text-[#6B7785] font-normal">
                  {" "}
                  / {data?.totals.totalTimestamps ?? 0}
                </span>
              </p>
            </div>
            <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-4">
              <p className="text-xs text-[#919EAD]">Saved Videos</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#E6EDF3] tabular-nums">
                {data?.totals.savedVideos ?? 0}
              </p>
            </div>
          </div>
        )}

        {/* 1-Year Heatmap */}
        {loading || !data ? (
          <Skeleton className="h-44 w-full" />
        ) : (
          <ActivityHeatmap
            points={data.activity.heatmapYear}
            title="Past Year Playback Activity"
            subtitle="Reflects active playback recorded inside Litask. Playback duration measures time spent watching, not mastery."
          />
        )}

        {/* Bar Chart */}
        {loading || !data ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <ActivityBarChart
            series7d={data.activity.series7d}
            series30d={data.activity.series30d}
            series12m={data.activity.series12m}
          />
        )}

        {/* Progress & Category Distribution */}
        {loading || !data ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-5">
              <h2 className="text-sm font-semibold text-[#E6EDF3] mb-4">
                Video Progress
              </h2>
              <div className="h-52 w-full" aria-label="Video progress chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={progressChartData}
                    margin={{ top: 6, right: 12, left: -18, bottom: 0 }}
                  >
                    <XAxis
                      dataKey="name"
                      tick={{ fill: "#919EAD", fontSize: 11 }}
                      axisLine={{ stroke: "#2A3441" }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: "#919EAD", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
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
                    />
                    <Bar dataKey="count" radius={[3, 3, 0, 0]} maxBarSize={48}>
                      {progressChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-lg border border-[#2A3441] bg-[#151B23] p-5">
              <h2 className="text-sm font-semibold text-[#E6EDF3] mb-4">
                Category Distribution
              </h2>
              {data.categoryDistribution.length === 0 ? (
                <p className="text-xs text-[#919EAD] py-16 text-center">
                  No videos saved yet.
                </p>
              ) : (
                <div
                  className="h-52 w-full"
                  aria-label="Category distribution chart"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.categoryDistribution}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                    >
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{ fill: "#919EAD", fontSize: 11 }}
                        axisLine={{ stroke: "#2A3441" }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={110}
                        tick={{ fill: "#E6EDF3", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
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
                      />
                      <Bar
                        dataKey="count"
                        radius={[0, 3, 3, 0]}
                        maxBarSize={24}
                      >
                        {data.categoryDistribution.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
