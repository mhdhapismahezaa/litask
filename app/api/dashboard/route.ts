import { NextResponse } from "next/server";
import { eachDayOfInterval, format, subDays } from "date-fns";
import { eq, sql } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { buildDailyActivitySeries } from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import { learningActivity, learningDays, timestamps } from "@/src/db/schema.ts";
import {
  getEnrichedLearningDays,
  getEnrichedVideosForUser,
} from "@/src/db/litask-data.ts";

export async function GET(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const url = new URL(req.url);
    const todayParam = url.searchParams.get("today");
    const todayStr =
      todayParam && /^\d{4}-\d{2}-\d{2}$/.test(todayParam)
        ? todayParam
        : format(new Date(), "yyyy-MM-dd");

    const [allVideos, allDays, activityRows, tsCountRow] = await Promise.all([
      getEnrichedVideosForUser(user.id),
      getEnrichedLearningDays(user.id),
      db
        .select({
          activityDate: learningActivity.activityDate,
          watchedSeconds: learningActivity.watchedSeconds,
          completedTimestampsCount: learningActivity.completedTimestampsCount,
        })
        .from(learningActivity)
        .where(eq(learningActivity.userId, user.id)),
      db
        .select({
          completed: sql<number>`count(*) filter (where ${timestamps.status} = 'completed')::int`,
        })
        .from(timestamps)
        .where(eq(timestamps.userId, user.id)),
    ]);

    // Continue Learning: Hybrid Pinned -> Recently Watched In Progress -> null
    const pinned = allVideos.find((v) => v.isPinned) ?? null;
    const recentInProgress =
      [...allVideos]
        .filter((v) => v.progressStatus === "in_progress" && v.lastWatchedAt)
        .sort(
          (a, b) =>
            new Date(b.lastWatchedAt!).getTime() -
            new Date(a.lastWatchedAt!).getTime(),
        )[0] ?? null;
    const continueLearning = pinned ?? recentInProgress;

    const todaySchedule =
      allDays.find((d) => d.scheduleDate === todayStr) ?? null;

    const recentVideos = [...allVideos]
      .sort((a, b) => {
        const at = a.lastWatchedAt
          ? new Date(a.lastWatchedAt).getTime()
          : new Date(a.createdAt).getTime();
        const bt = b.lastWatchedAt
          ? new Date(b.lastWatchedAt).getTime()
          : new Date(b.createdAt).getTime();
        return bt - at;
      })
      .slice(0, 4);

    const totalLearningSeconds = activityRows.reduce(
      (acc, r) => acc + Math.max(0, r.watchedSeconds),
      0,
    );

    const todayObj = new Date(`${todayStr}T12:00:00`);
    const last84Dates = eachDayOfInterval({
      start: subDays(todayObj, 83),
      end: todayObj,
    }).map((d) => format(d, "yyyy-MM-dd"));

    const last30Dates = eachDayOfInterval({
      start: subDays(todayObj, 29),
      end: todayObj,
    }).map((d) => format(d, "yyyy-MM-dd"));

    const last7Dates = eachDayOfInterval({
      start: subDays(todayObj, 6),
      end: todayObj,
    }).map((d) => format(d, "yyyy-MM-dd"));

    const last365Dates = eachDayOfInterval({
      start: subDays(todayObj, 364),
      end: todayObj,
    }).map((d) => format(d, "yyyy-MM-dd"));

    const heatmap12w = buildDailyActivitySeries(activityRows, last84Dates);
    const series7d = buildDailyActivitySeries(activityRows, last7Dates);
    const series30d = buildDailyActivitySeries(activityRows, last30Dates);
    const series365d = buildDailyActivitySeries(activityRows, last365Dates);

    // Aggregate 12 months
    const monthMap = new Map<
      string,
      { watchedSeconds: number; completedTimestamps: number }
    >();
    for (const pt of series365d) {
      const mKey = pt.date.slice(0, 7);
      const prev = monthMap.get(mKey) ?? {
        watchedSeconds: 0,
        completedTimestamps: 0,
      };
      monthMap.set(mKey, {
        watchedSeconds: prev.watchedSeconds + pt.watchedSeconds,
        completedTimestamps: prev.completedTimestamps + pt.completedTimestamps,
      });
    }
    const series12m = [...monthMap.entries()].map(([month, v]) => ({
      date: month,
      watchedSeconds: v.watchedSeconds,
      watchedMinutes: Math.round((v.watchedSeconds / 60) * 10) / 10,
      completedTimestamps: v.completedTimestamps,
    }));

    return NextResponse.json({
      continueLearning,
      todaySchedule,
      overview: {
        learningDaysCount: allDays.length,
        completedTimestampsCount: tsCountRow[0]?.completed ?? 0,
        totalLearningSeconds,
        savedVideosCount: allVideos.length,
      },
      recentVideos,
      activity: {
        heatmap12w,
        series7d,
        series30d,
        series12m,
      },
    });
  } catch (error) {
    console.error("GET /api/dashboard failed:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard." },
      { status: 500 },
    );
  }
}
