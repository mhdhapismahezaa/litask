import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, updateScheduleSchema } from "@/src/lib/validation.ts";
import { db } from "@/src/db/index.ts";
import {
  learningDayTimestamps,
  learningDays,
  timestamps,
} from "@/src/db/schema.ts";
import { getEnrichedLearningDays } from "@/src/db/litask-data.ts";

export async function GET(
  req: Request,
  context: { params: Promise<{ scheduleId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { scheduleId } = await context.params;
  if (!uuidSchema.safeParse(scheduleId).success) {
    return NextResponse.json(
      { error: "Invalid schedule ID." },
      { status: 400 },
    );
  }

  try {
    const [day] = await getEnrichedLearningDays(user.id, { scheduleId });
    if (!day)
      return NextResponse.json(
        { error: "Learning day not found." },
        { status: 404 },
      );
    return NextResponse.json({ learningDay: day });
  } catch (error) {
    console.error("GET /api/schedules/[scheduleId] failed:", error);
    return NextResponse.json(
      { error: "Failed to load learning day." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ scheduleId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { scheduleId } = await context.params;
  if (!uuidSchema.safeParse(scheduleId).success) {
    return NextResponse.json(
      { error: "Invalid schedule ID." },
      { status: 400 },
    );
  }

  try {
    const body = await req.json();
    const parsed = updateScheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid schedule update.",
        },
        { status: 400 },
      );
    }

    const existingRows = await db
      .select()
      .from(learningDays)
      .where(
        and(eq(learningDays.id, scheduleId), eq(learningDays.userId, user.id)),
      )
      .limit(1);

    if (existingRows.length === 0) {
      return NextResponse.json(
        { error: "Learning day not found." },
        { status: 404 },
      );
    }
    const existing = existingRows[0];

    await db.transaction(async (tx) => {
      await tx
        .update(learningDays)
        .set({
          ...(parsed.data.scheduleDate !== undefined
            ? { scheduleDate: parsed.data.scheduleDate }
            : {}),
          ...(parsed.data.dayNumber !== undefined
            ? { dayNumber: parsed.data.dayNumber }
            : {}),
          ...(parsed.data.targetMinutes !== undefined
            ? { targetMinutes: parsed.data.targetMinutes }
            : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(learningDays.id, scheduleId),
            eq(learningDays.userId, user.id),
          ),
        );

      if (
        parsed.data.timestampIds &&
        existing.videoId &&
        !existing.isSourceDeleted
      ) {
        const tsRows = await tx
          .select()
          .from(timestamps)
          .where(
            and(
              eq(timestamps.userId, user.id),
              eq(timestamps.videoId, existing.videoId),
              inArray(timestamps.id, [...new Set(parsed.data.timestampIds)]),
            ),
          )
          .orderBy(timestamps.sortOrder, timestamps.startSeconds);

        const existingItems = await tx
          .select()
          .from(learningDayTimestamps)
          .where(eq(learningDayTimestamps.learningDayId, scheduleId));
        const existingStatusByTs = new Map(
          existingItems
            .filter((i) => i.timestampId)
            .map((i) => [i.timestampId!, i]),
        );

        await tx
          .delete(learningDayTimestamps)
          .where(eq(learningDayTimestamps.learningDayId, scheduleId));

        if (tsRows.length > 0) {
          await tx.insert(learningDayTimestamps).values(
            tsRows.map((t, index) => {
              const prev = existingStatusByTs.get(t.id);
              return {
                learningDayId: scheduleId,
                timestampId: t.id,
                titleSnapshot: t.title,
                startSecondsSnapshot: t.startSeconds,
                endSecondsSnapshot: t.endSeconds,
                classificationSnapshot: t.classification,
                status: prev?.status ?? "not_started",
                completedAt: prev?.completedAt ?? null,
                sortOrder: index,
              };
            }),
          );
        }
      }
    });

    const [updated] = await getEnrichedLearningDays(user.id, { scheduleId });
    return NextResponse.json({ learningDay: updated });
  } catch (error: unknown) {
    const pgErr = error as { code?: string; cause?: { code?: string } };
    if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
      return NextResponse.json(
        {
          conflict: true,
          error: "That date already has another Learning Day scheduled.",
        },
        { status: 409 },
      );
    }
    console.error("PATCH /api/schedules/[scheduleId] failed:", error);
    return NextResponse.json(
      { error: "Failed to update learning day." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ scheduleId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { scheduleId } = await context.params;
  if (!uuidSchema.safeParse(scheduleId).success) {
    return NextResponse.json(
      { error: "Invalid schedule ID." },
      { status: 400 },
    );
  }

  try {
    const deleted = await db
      .delete(learningDays)
      .where(
        and(eq(learningDays.id, scheduleId), eq(learningDays.userId, user.id)),
      )
      .returning({ id: learningDays.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Learning day not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/schedules/[scheduleId] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete learning day." },
      { status: 500 },
    );
  }
}
