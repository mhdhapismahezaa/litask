import { NextResponse } from "next/server";
import { and, eq, inArray, lt } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, updateVideoSchema } from "@/src/lib/validation.ts";
import {
  getVideoDisplayTitle,
  isTimestampOutOfRange,
} from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import {
  categories,
  channels,
  learningDays,
  tags,
  timestamps,
  videoNotes,
  videoTags,
  videos,
} from "@/src/db/schema.ts";
import {
  getEnrichedVideosForUser,
  getTimestampsForVideo,
} from "@/src/db/litask-data.ts";

export async function GET(
  req: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { videoId } = await context.params;
  if (!uuidSchema.safeParse(videoId).success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  try {
    const [video] = await getEnrichedVideosForUser(user.id, { videoId });
    if (!video)
      return NextResponse.json({ error: "Video not found." }, { status: 404 });

    const [tsList, noteRows] = await Promise.all([
      getTimestampsForVideo(user.id, videoId),
      db
        .select()
        .from(videoNotes)
        .where(
          and(eq(videoNotes.userId, user.id), eq(videoNotes.videoId, videoId)),
        )
        .limit(1),
    ]);

    return NextResponse.json({
      video,
      timestamps: tsList,
      notes: noteRows[0]
        ? {
            contentJson: noteRows[0].contentJson,
            contentHtml: noteRows[0].contentHtml,
            updatedAt: noteRows[0].updatedAt.toISOString(),
          }
        : null,
    });
  } catch (error) {
    console.error("GET /api/videos/[videoId] failed:", error);
    return NextResponse.json(
      { error: "Failed to load video workspace." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { videoId } = await context.params;
  if (!uuidSchema.safeParse(videoId).success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateVideoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 },
      );
    }

    const existingRows = await db
      .select()
      .from(videos)
      .where(and(eq(videos.id, videoId), eq(videos.userId, user.id)))
      .limit(1);

    if (existingRows.length === 0) {
      return NextResponse.json({ error: "Video not found." }, { status: 404 });
    }

    const data = parsed.data;
    const channelId = data.channelId === "" ? null : data.channelId;
    const categoryId = data.categoryId === "" ? null : data.categoryId;

    if (channelId) {
      const ch = await db
        .select({ id: channels.id })
        .from(channels)
        .where(and(eq(channels.id, channelId), eq(channels.userId, user.id)))
        .limit(1);
      if (ch.length === 0) {
        return NextResponse.json(
          { error: "Selected channel not found." },
          { status: 400 },
        );
      }
    }

    if (categoryId) {
      const cat = await db
        .select({ id: categories.id })
        .from(categories)
        .where(
          and(eq(categories.id, categoryId), eq(categories.userId, user.id)),
        )
        .limit(1);
      if (cat.length === 0) {
        return NextResponse.json(
          { error: "Selected category not found." },
          { status: 400 },
        );
      }
    }

    let validTagIds: string[] | undefined;
    if (data.tagIds !== undefined) {
      const uniqueTagIds = [...new Set(data.tagIds)];
      if (uniqueTagIds.length > 0) {
        const foundTags = await db
          .select({ id: tags.id })
          .from(tags)
          .where(and(eq(tags.userId, user.id), inArray(tags.id, uniqueTagIds)));
        validTagIds = foundTags.map((t) => t.id);
      } else {
        validTagIds = [];
      }
    }

    let outOfRangeCount = 0;

    await db.transaction(async (tx) => {
      if (data.isPinned === true) {
        await tx
          .update(videos)
          .set({ isPinned: false, updatedAt: new Date() })
          .where(and(eq(videos.userId, user.id), eq(videos.isPinned, true)));
      }

      const updateFields: Record<string, unknown> = { updatedAt: new Date() };
      if (data.customTitle !== undefined) {
        updateFields.customTitle = data.customTitle?.trim() || null;
      }
      if (channelId !== undefined) updateFields.channelId = channelId;
      if (categoryId !== undefined) updateFields.categoryId = categoryId;
      if (data.durationSeconds !== undefined)
        updateFields.durationSeconds = data.durationSeconds;
      if (data.originalTitle !== undefined)
        updateFields.originalTitle = data.originalTitle;
      if (data.youtubeChannelName !== undefined) {
        updateFields.youtubeChannelName = data.youtubeChannelName;
      }
      if (data.thumbnailUrl !== undefined)
        updateFields.thumbnailUrl = data.thumbnailUrl;
      if (data.isPinned !== undefined) updateFields.isPinned = data.isPinned;
      if (data.lastPositionSeconds !== undefined) {
        updateFields.lastPositionSeconds = data.lastPositionSeconds;
        updateFields.lastWatchedAt = new Date();
      }

      await tx
        .update(videos)
        .set(updateFields)
        .where(and(eq(videos.id, videoId), eq(videos.userId, user.id)));

      if (validTagIds !== undefined) {
        await tx.delete(videoTags).where(eq(videoTags.videoId, videoId));
        if (validTagIds.length > 0) {
          await tx
            .insert(videoTags)
            .values(validTagIds.map((tagId) => ({ videoId, tagId })));
        }
      }

      if (data.durationSeconds !== undefined && data.durationSeconds > 0) {
        const tsList = await tx
          .select({ id: timestamps.id, endSeconds: timestamps.endSeconds })
          .from(timestamps)
          .where(
            and(
              eq(timestamps.userId, user.id),
              eq(timestamps.videoId, videoId),
            ),
          );

        for (const t of tsList) {
          const oor = isTimestampOutOfRange(t.endSeconds, data.durationSeconds);
          if (oor) outOfRangeCount += 1;
          await tx
            .update(timestamps)
            .set({ isOutOfRange: oor, updatedAt: new Date() })
            .where(eq(timestamps.id, t.id));
        }
      }
    });

    const [updated] = await getEnrichedVideosForUser(user.id, { videoId });
    return NextResponse.json({ video: updated, outOfRangeCount });
  } catch (error) {
    console.error("PATCH /api/videos/[videoId] failed:", error);
    return NextResponse.json(
      { error: "Failed to update video." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ videoId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { videoId } = await context.params;
  if (!uuidSchema.safeParse(videoId).success) {
    return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const existing = await tx
        .select({
          id: videos.id,
          youtubeVideoId: videos.youtubeVideoId,
          originalTitle: videos.originalTitle,
          customTitle: videos.customTitle,
          youtubeChannelName: videos.youtubeChannelName,
          thumbnailUrl: videos.thumbnailUrl,
          channelId: videos.channelId,
        })
        .from(videos)
        .where(and(eq(videos.id, videoId), eq(videos.userId, user.id)))
        .limit(1);

      if (existing.length === 0) return false;
      const vid = existing[0];

      let channelNameSnapshot = vid.youtubeChannelName;
      if (vid.channelId) {
        const chRows = await tx
          .select({ name: channels.name })
          .from(channels)
          .where(eq(channels.id, vid.channelId))
          .limit(1);
        if (chRows[0]) channelNameSnapshot = chRows[0].name;
      }

      // Preserve snapshot metadata on all linked Learning Days before hard-deleting video
      await tx
        .update(learningDays)
        .set({
          videoTitleSnapshot: getVideoDisplayTitle(vid),
          originalTitleSnapshot: vid.originalTitle,
          customTitleSnapshot: vid.customTitle,
          channelNameSnapshot: channelNameSnapshot ?? null,
          thumbnailUrlSnapshot: vid.thumbnailUrl,
          youtubeVideoIdSnapshot: vid.youtubeVideoId,
          isSourceDeleted: true,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(learningDays.userId, user.id),
            eq(learningDays.videoId, videoId),
          ),
        );

      // Hard delete video (cascades timestamps, video_notes, timestamp_notes, video_tags, watch_later)
      await tx
        .delete(videos)
        .where(and(eq(videos.id, videoId), eq(videos.userId, user.id)));
      return true;
    });

    // Unused lt import guard avoided
    void lt;

    if (!result)
      return NextResponse.json({ error: "Video not found." }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/videos/[videoId] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete video." },
      { status: 500 },
    );
  }
}
