import { NextResponse } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { createScheduleSchema } from "@/src/lib/validation.ts";
import { getVideoDisplayTitle } from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import {
  channels,
  learningDayTimestamps,
  learningDays,
  timestamps,
  videos,
} from "@/src/db/schema.ts";
import { getEnrichedLearningDays } from "@/src/db/litask-data.ts";

export async function GET(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const days = await getEnrichedLearningDays(user.id);
    return NextResponse.json({ learningDays: days });
  } catch (error) {
    console.error("GET /api/schedules failed:", error);
    return NextResponse.json(
      { error: "Failed to load learning schedule." },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = createScheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid schedule data." },
        { status: 400 },
      );
    }

    const existingDate = await db
      .select({
        id: learningDays.id,
        dayNumber: learningDays.dayNumber,
        scheduleDate: learningDays.scheduleDate,
        videoTitleSnapshot: learningDays.videoTitleSnapshot,
      })
      .from(learningDays)
      .where(
        and(
          eq(learningDays.userId, user.id),
          eq(learningDays.scheduleDate, parsed.data.scheduleDate),
        ),
      )
      .limit(1);

    if (existingDate.length > 0) {
      return NextResponse.json(
        {
          conflict: true,
          existingDay: existingDate[0],
          error: `A learning day already exists on ${parsed.data.scheduleDate}. Choose another date.`,
        },
        { status: 409 },
      );
    }

    const vidRows = await db
      .select()
      .from(videos)
      .where(
        and(eq(videos.id, parsed.data.videoId), eq(videos.userId, user.id)),
      )
      .limit(1);
    if (vidRows.length === 0) {
      return NextResponse.json(
        { error: "Selected video not found." },
        { status: 404 },
      );
    }
    const video = vidRows[0];

    const uniqueTsIds = [...new Set(parsed.data.timestampIds)];
    const tsRows = await db
      .select()
      .from(timestamps)
      .where(
        and(
          eq(timestamps.userId, user.id),
          eq(timestamps.videoId, video.id),
          inArray(timestamps.id, uniqueTsIds),
        ),
      )
      .orderBy(timestamps.sortOrder, timestamps.startSeconds);

    if (tsRows.length === 0) {
      return NextResponse.json(
        { error: "Selected timestamps must belong to the chosen video." },
        { status: 400 },
      );
    }

    let channelNameSnapshot = video.youtubeChannelName;
    if (video.channelId) {
      const chRows = await db
        .select({ name: channels.name })
        .from(channels)
        .where(eq(channels.id, video.channelId))
        .limit(1);
      if (chRows[0]) channelNameSnapshot = chRows[0].name;
    }

    const created = await db.transaction(async (tx) => {
      let dayNumber = parsed.data.dayNumber;
      if (!dayNumber) {
        const [{ maxDay }] = await tx
          .select({
            maxDay: sql<number>`coalesce(max(${learningDays.dayNumber}), 0)::int`,
          })
          .from(learningDays)
          .where(eq(learningDays.userId, user.id));
        dayNumber = (maxDay ?? 0) + 1;
      }

      const [day] = await tx
        .insert(learningDays)
        .values({
          userId: user.id,
          scheduleDate: parsed.data.scheduleDate,
          dayNumber,
          videoId: video.id,
          youtubeVideoIdSnapshot: video.youtubeVideoId,
          videoTitleSnapshot: getVideoDisplayTitle(video),
          originalTitleSnapshot: video.originalTitle,
          customTitleSnapshot: video.customTitle,
          channelNameSnapshot: channelNameSnapshot ?? null,
          thumbnailUrlSnapshot: video.thumbnailUrl,
          targetMinutes: parsed.data.targetMinutes,
          isSourceDeleted: false,
        })
        .returning();

      await tx.insert(learningDayTimestamps).values(
        tsRows.map((t, index) => ({
          learningDayId: day.id,
          timestampId: t.id,
          titleSnapshot: t.title,
          startSecondsSnapshot: t.startSeconds,
          endSecondsSnapshot: t.endSeconds,
          classificationSnapshot: t.classification,
          status: "not_started",
          sortOrder: index,
        })),
      );

      return day;
    });

    const [enriched] = await getEnrichedLearningDays(user.id, {
      scheduleId: created.id,
    });
    return NextResponse.json({ learningDay: enriched }, { status: 201 });
  } catch (error: unknown) {
    const pgErr = error as { code?: string; cause?: { code?: string } };
    if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
      return NextResponse.json(
        {
          conflict: true,
          error: "This date already has a Learning Day scheduled.",
        },
        { status: 409 },
      );
    }
    console.error("POST /api/schedules failed:", error);
    return NextResponse.json(
      { error: "Failed to create learning day." },
      { status: 500 },
    );
  }
}
