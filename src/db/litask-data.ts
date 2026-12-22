import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "./index.ts";
import {
  categories,
  channels,
  learningDayTimestamps,
  learningDays,
  tags,
  timestampNotes,
  timestamps,
  videoNotes,
  videoTags,
  videos,
  watchLater,
} from "./schema.ts";
import {
  calculateWeightedProgress,
  deriveVideoProgressStatus,
  getVideoDisplayTitle,
  type TimestampClassification,
  type TimestampStatus,
} from "../lib/domain.ts";
import type {
  LearningDayItem,
  LearningDayTimestampItem,
  TagItem,
  TimestampItem,
  VideoItem,
} from "../lib/types.ts";

export async function getEnrichedVideosForUser(
  userId: string,
  options?: {
    videoId?: string;
    categoryId?: string | null;
    channelId?: string | null;
    tagId?: string | null;
    search?: string;
    progress?: string;
    classification?: string;
    hasNotes?: string;
    dateAdded?: string;
    sort?: string;
  },
): Promise<VideoItem[]> {
  try {
    const conditions = [eq(videos.userId, userId)];
    if (options?.videoId) conditions.push(eq(videos.id, options.videoId));
    if (options?.categoryId === "uncategorized") {
      // Filtered in-memory below cleanly
    } else if (options?.categoryId && options.categoryId !== "all") {
      conditions.push(eq(videos.categoryId, options.categoryId));
    }
    if (options?.channelId && options.channelId !== "all") {
      conditions.push(eq(videos.channelId, options.channelId));
    }

    const videoRows = await db
      .select({
        id: videos.id,
        youtubeVideoId: videos.youtubeVideoId,
        originalTitle: videos.originalTitle,
        customTitle: videos.customTitle,
        youtubeChannelName: videos.youtubeChannelName,
        thumbnailUrl: videos.thumbnailUrl,
        durationSeconds: videos.durationSeconds,
        channelId: videos.channelId,
        categoryId: videos.categoryId,
        lastPositionSeconds: videos.lastPositionSeconds,
        lastWatchedAt: videos.lastWatchedAt,
        isPinned: videos.isPinned,
        createdAt: videos.createdAt,
        updatedAt: videos.updatedAt,
        channelName: channels.name,
        channelImageUrl: channels.profileImageUrl,
        categoryName: categories.name,
        categoryColor: categories.color,
      })
      .from(videos)
      .leftJoin(channels, eq(videos.channelId, channels.id))
      .leftJoin(categories, eq(videos.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(desc(videos.createdAt));

    if (videoRows.length === 0) return [];

    const videoIds = videoRows.map((v) => v.id);

    const [tagLinks, tsRows, vNoteRows, wlRows] = await Promise.all([
      db
        .select({
          videoId: videoTags.videoId,
          tagId: tags.id,
          name: tags.name,
          color: tags.color,
        })
        .from(videoTags)
        .innerJoin(tags, eq(videoTags.tagId, tags.id))
        .where(inArray(videoTags.videoId, videoIds)),
      db
        .select({
          id: timestamps.id,
          videoId: timestamps.videoId,
          title: timestamps.title,
          description: timestamps.description,
          startSeconds: timestamps.startSeconds,
          endSeconds: timestamps.endSeconds,
          classification: timestamps.classification,
          status: timestamps.status,
          sortOrder: timestamps.sortOrder,
        })
        .from(timestamps)
        .where(
          and(
            eq(timestamps.userId, userId),
            inArray(timestamps.videoId, videoIds),
          ),
        ),
      db
        .select({
          videoId: videoNotes.videoId,
          contentHtml: videoNotes.contentHtml,
        })
        .from(videoNotes)
        .where(
          and(
            eq(videoNotes.userId, userId),
            inArray(videoNotes.videoId, videoIds),
          ),
        ),
      db
        .select({ videoId: watchLater.videoId })
        .from(watchLater)
        .where(
          and(
            eq(watchLater.userId, userId),
            inArray(watchLater.videoId, videoIds),
          ),
        ),
    ]);

    const tagsByVideo = new Map<string, TagItem[]>();
    for (const row of tagLinks) {
      const list = tagsByVideo.get(row.videoId) ?? [];
      list.push({ id: row.tagId, name: row.name, color: row.color });
      tagsByVideo.set(row.videoId, list);
    }

    const tsByVideo = new Map<string, typeof tsRows>();
    for (const row of tsRows) {
      const list = tsByVideo.get(row.videoId) ?? [];
      list.push(row);
      tsByVideo.set(row.videoId, list);
    }

    const notesSet = new Set<string>();
    for (const row of vNoteRows) {
      const stripped = row.contentHtml.replace(/<[^>]*>/g, "").trim();
      if (stripped.length > 0) notesSet.add(row.videoId);
    }

    const wlSet = new Set(wlRows.map((w) => w.videoId));
    const searchLower = options?.search?.trim().toLowerCase() ?? "";
    const nowMs = Date.now();

    let items: VideoItem[] = videoRows.map((v) => {
      const vTs = tsByVideo.get(v.id) ?? [];
      const progressPercent = calculateWeightedProgress(
        vTs.map((t) => ({
          startSeconds: t.startSeconds,
          endSeconds: t.endSeconds,
          status: t.status as TimestampStatus,
        })),
      );
      const hasStartedTs = vTs.some(
        (t) => t.status === "in_progress" || t.status === "completed",
      );
      const progressStatus = deriveVideoProgressStatus(
        progressPercent,
        v.lastPositionSeconds,
        hasStartedTs,
      );
      const completedTimestampCount = vTs.filter(
        (t) => t.status === "completed",
      ).length;

      let matchedTimestamp: VideoItem["matchedTimestamp"] = null;
      if (searchLower) {
        const hit = vTs.find(
          (t) =>
            t.title.toLowerCase().includes(searchLower) ||
            (t.description ?? "").toLowerCase().includes(searchLower),
        );
        if (hit) {
          matchedTimestamp = {
            id: hit.id,
            title: hit.title,
            startSeconds: hit.startSeconds,
            endSeconds: hit.endSeconds,
          };
        }
      }

      return {
        id: v.id,
        youtubeVideoId: v.youtubeVideoId,
        originalTitle: v.originalTitle,
        customTitle: v.customTitle,
        displayTitle: getVideoDisplayTitle(v),
        youtubeChannelName: v.youtubeChannelName,
        thumbnailUrl: v.thumbnailUrl,
        durationSeconds: v.durationSeconds,
        channelId: v.channelId,
        channelName: v.channelName,
        channelImageUrl: v.channelImageUrl,
        categoryId: v.categoryId,
        categoryName: v.categoryName,
        categoryColor: v.categoryColor,
        lastPositionSeconds: v.lastPositionSeconds,
        lastWatchedAt: v.lastWatchedAt ? v.lastWatchedAt.toISOString() : null,
        isPinned: v.isPinned,
        progressPercent,
        progressStatus,
        timestampCount: vTs.length,
        completedTimestampCount,
        hasNotes: notesSet.has(v.id),
        isWatchLater: wlSet.has(v.id),
        tags: tagsByVideo.get(v.id) ?? [],
        matchedTimestamp,
        createdAt: v.createdAt.toISOString(),
        updatedAt: v.updatedAt.toISOString(),
      };
    });

    if (options?.categoryId === "uncategorized") {
      items = items.filter((v) => !v.categoryId);
    }

    if (options?.tagId && options.tagId !== "all") {
      items = items.filter((v) => v.tags.some((t) => t.id === options.tagId));
    }

    if (options?.progress && options.progress !== "all") {
      items = items.filter((v) => v.progressStatus === options.progress);
    }

    if (options?.classification && options.classification !== "all") {
      items = items.filter((v) => {
        const vTs = tsByVideo.get(v.id) ?? [];
        return vTs.some((t) => t.classification === options.classification);
      });
    }

    if (options?.hasNotes === "yes") {
      items = items.filter((v) => v.hasNotes);
    } else if (options?.hasNotes === "no") {
      items = items.filter((v) => !v.hasNotes);
    }

    if (options?.dateAdded && options.dateAdded !== "all") {
      const days =
        options.dateAdded === "7d"
          ? 7
          : options.dateAdded === "30d"
            ? 30
            : options.dateAdded === "90d"
              ? 90
              : 0;
      if (days > 0) {
        const cutoff = nowMs - days * 86400_000;
        items = items.filter((v) => new Date(v.createdAt).getTime() >= cutoff);
      }
    }

    if (searchLower) {
      items = items.filter((v) => {
        return (
          v.originalTitle.toLowerCase().includes(searchLower) ||
          (v.customTitle ?? "").toLowerCase().includes(searchLower) ||
          (v.channelName ?? "").toLowerCase().includes(searchLower) ||
          (v.youtubeChannelName ?? "").toLowerCase().includes(searchLower) ||
          (v.categoryName ?? "").toLowerCase().includes(searchLower) ||
          v.tags.some((t) => t.name.toLowerCase().includes(searchLower)) ||
          Boolean(v.matchedTimestamp)
        );
      });
    }

    const sort = options?.sort ?? "recent";
    items.sort((a, b) => {
      switch (sort) {
        case "oldest":
          return (
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          );
        case "title_asc":
          return a.displayTitle.localeCompare(b.displayTitle);
        case "title_desc":
          return b.displayTitle.localeCompare(a.displayTitle);
        case "progress_high":
          return b.progressPercent - a.progressPercent;
        case "progress_low":
          return a.progressPercent - b.progressPercent;
        case "duration_long":
          return b.durationSeconds - a.durationSeconds;
        case "duration_short":
          return a.durationSeconds - b.durationSeconds;
        case "recent_watched": {
          const at = a.lastWatchedAt ? new Date(a.lastWatchedAt).getTime() : 0;
          const bt = b.lastWatchedAt ? new Date(b.lastWatchedAt).getTime() : 0;
          return bt - at;
        }
        case "recent":
        default:
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
      }
    });

    return items;
  } catch (error) {
    console.error("Failed to query enriched videos:", error);
    throw new Error("Failed to load videos.", { cause: error });
  }
}

export async function getTimestampsForVideo(
  userId: string,
  videoId: string,
): Promise<TimestampItem[]> {
  try {
    const rows = await db
      .select()
      .from(timestamps)
      .where(
        and(eq(timestamps.userId, userId), eq(timestamps.videoId, videoId)),
      )
      .orderBy(timestamps.sortOrder, timestamps.startSeconds);

    if (rows.length === 0) return [];

    const noteRows = await db
      .select({
        timestampId: timestampNotes.timestampId,
        contentHtml: timestampNotes.contentHtml,
      })
      .from(timestampNotes)
      .where(
        and(
          eq(timestampNotes.userId, userId),
          inArray(
            timestampNotes.timestampId,
            rows.map((r) => r.id),
          ),
        ),
      );

    const hasNotesSet = new Set<string>();
    for (const nr of noteRows) {
      if (nr.contentHtml.replace(/<[^>]*>/g, "").trim().length > 0) {
        hasNotesSet.add(nr.timestampId);
      }
    }

    return rows.map((r) => ({
      id: r.id,
      videoId: r.videoId,
      title: r.title,
      description: r.description,
      startSeconds: r.startSeconds,
      endSeconds: r.endSeconds,
      classification: r.classification as TimestampClassification,
      status: r.status as TimestampStatus,
      sortOrder: r.sortOrder,
      isOutOfRange: r.isOutOfRange,
      hasNotes: hasNotesSet.has(r.id),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  } catch (error) {
    console.error("Failed to load timestamps:", error);
    throw new Error("Failed to load timestamps.", { cause: error });
  }
}

export async function getEnrichedLearningDays(
  userId: string,
  options?: { scheduleId?: string; scheduleDate?: string },
): Promise<LearningDayItem[]> {
  try {
    const conditions = [eq(learningDays.userId, userId)];
    if (options?.scheduleId)
      conditions.push(eq(learningDays.id, options.scheduleId));
    if (options?.scheduleDate)
      conditions.push(eq(learningDays.scheduleDate, options.scheduleDate));

    const dayRows = await db
      .select()
      .from(learningDays)
      .where(and(...conditions))
      .orderBy(desc(learningDays.scheduleDate));

    if (dayRows.length === 0) return [];

    const dayIds = dayRows.map((d) => d.id);
    const tsRows = await db
      .select()
      .from(learningDayTimestamps)
      .where(inArray(learningDayTimestamps.learningDayId, dayIds))
      .orderBy(
        learningDayTimestamps.sortOrder,
        learningDayTimestamps.startSecondsSnapshot,
      );

    const byDay = new Map<string, LearningDayTimestampItem[]>();
    for (const t of tsRows) {
      const list = byDay.get(t.learningDayId) ?? [];
      list.push({
        id: t.id,
        learningDayId: t.learningDayId,
        timestampId: t.timestampId,
        titleSnapshot: t.titleSnapshot,
        startSecondsSnapshot: t.startSecondsSnapshot,
        endSecondsSnapshot: t.endSecondsSnapshot,
        classificationSnapshot:
          t.classificationSnapshot as TimestampClassification,
        status: t.status as TimestampStatus,
        sortOrder: t.sortOrder,
        completedAt: t.completedAt ? t.completedAt.toISOString() : null,
      });
      byDay.set(t.learningDayId, list);
    }

    return dayRows.map((d) => {
      const items = byDay.get(d.id) ?? [];
      const selectedDurationSeconds = items.reduce(
        (acc, it) =>
          acc + Math.max(0, it.endSecondsSnapshot - it.startSecondsSnapshot),
        0,
      );
      const progressPercent = calculateWeightedProgress(
        items.map((it) => ({
          startSeconds: it.startSecondsSnapshot,
          endSeconds: it.endSecondsSnapshot,
          status: it.status,
        })),
      );
      const completedTimestampCount = items.filter(
        (it) => it.status === "completed",
      ).length;
      const anyStarted = items.some(
        (it) => it.status === "in_progress" || it.status === "completed",
      );
      const status =
        progressPercent >= 100
          ? "completed"
          : anyStarted
            ? "in_progress"
            : "not_started";

      return {
        id: d.id,
        scheduleDate: d.scheduleDate,
        dayNumber: d.dayNumber,
        videoId: d.videoId,
        youtubeVideoIdSnapshot: d.youtubeVideoIdSnapshot,
        videoTitleSnapshot: d.videoTitleSnapshot,
        originalTitleSnapshot: d.originalTitleSnapshot,
        customTitleSnapshot: d.customTitleSnapshot,
        channelNameSnapshot: d.channelNameSnapshot,
        thumbnailUrlSnapshot: d.thumbnailUrlSnapshot,
        targetMinutes: d.targetMinutes,
        isSourceDeleted: d.isSourceDeleted,
        selectedDurationSeconds,
        progressPercent,
        status,
        timestampCount: items.length,
        completedTimestampCount,
        timestamps: items,
        createdAt: d.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error("Failed to load learning days:", error);
    throw new Error("Failed to load learning schedule.", { cause: error });
  }
}
