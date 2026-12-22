import { NextResponse } from "next/server";
import { eachDayOfInterval, format, subDays } from "date-fns";
import { eq, sql } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { buildDailyActivitySeries } from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import { learningActivity, learningDays, timestamps } from "@/src/db/schema.ts";
import { getEnrichedVideosForUser } from "@/src/db/litask-data.ts";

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

    const [allVideos, activityRows, daysCountRow, tsCountRow] =
      await Promise.all([
        getEnrichedVideosForUser(user.id),
        db
          .select({
            activityDate: learningActivity.activityDate,
            watchedSeconds: learningActivity.watchedSeconds,
            completedTimestampsCount: learningActivity.completedTimestampsCount,
          })
          .from(learningActivity)
          .where(eq(learningActivity.userId, user.id)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(learningDays)
          .where(eq(learningDays.userId, user.id)),
        db
          .select({
            completed: sql<number>`count(*) filter (where ${timestamps.status} = 'completed')::int`,
            total: sql<number>`count(*)::int`,
          })
          .from(timestamps)
          .where(eq(timestamps.userId, user.id)),
      ]);

    const todayObj = new Date(`${todayStr}T12:00:00`);
    const yearDates = eachDayOfInterval({
      start: subDays(todayObj, 364),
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

    const heatmapYear = buildDailyActivitySeries(activityRows, yearDates);
    const series30d = buildDailyActivitySeries(activityRows, last30Dates);
    const series7d = buildDailyActivitySeries(activityRows, last7Dates);

    const monthMap = new Map<
      string,
      { watchedSeconds: number; completedTimestamps: number }
    >();
    for (const pt of heatmapYear) {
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

    // Category distribution
    const catCounts = new Map<
      string,
      { name: string; color: string; count: number }
    >();
    for (const v of allVideos) {
      const key = v.categoryId ?? "uncategorized";
      const prev = catCounts.get(key) ?? {
        name: v.categoryName ?? "Uncategorized",
        color: v.categoryColor ?? "#64748B",
        count: 0,
      };
      prev.count += 1;
      catCounts.set(key, prev);
    }

    const progressBuckets = {
      not_started: allVideos.filter((v) => v.progressStatus === "not_started")
        .length,
      in_progress: allVideos.filter((v) => v.progressStatus === "in_progress")
        .length,
      completed: allVideos.filter((v) => v.progressStatus === "completed")
        .length,
    };

    const totalLearningSeconds = activityRows.reduce(
      (acc, r) => acc + Math.max(0, r.watchedSeconds),
      0,
    );

    return NextResponse.json({
      totals: {
        totalLearningSeconds,
        totalLearningDays: daysCountRow[0]?.count ?? 0,
        completedTimestamps: tsCountRow[0]?.completed ?? 0,
        totalTimestamps: tsCountRow[0]?.total ?? 0,
        savedVideos: allVideos.length,
      },
      activity: {
        heatmapYear,
        series7d,
        series30d,
        series12m,
      },
      categoryDistribution: [...catCounts.values()].sort(
        (a, b) => b.count - a.count,
      ),
      videoProgress: progressBuckets,
    });
  } catch (error) {
    console.error("GET /api/statistics failed:", error);
    return NextResponse.json(
      { error: "Failed to load statistics." },
      { status: 500 },
    );
  }
}
