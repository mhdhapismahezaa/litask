import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, updateTimestampSchema } from "@/src/lib/validation.ts";
import {
  isTimestampOutOfRange,
  validateTimestampRange,
} from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import {
  learningDayTimestamps,
  learningDays,
  timestamps,
  videos,
} from "@/src/db/schema.ts";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ timestampId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { timestampId } = await context.params;
  if (!uuidSchema.safeParse(timestampId).success) {
    return NextResponse.json(
      { error: "Invalid timestamp ID." },
      { status: 400 },
    );
  }

  try {
    const body = await req.json();
    const parsed = updateTimestampSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid timestamp update.",
        },
        { status: 400 },
      );
    }

    const existingRows = await db
      .select()
      .from(timestamps)
      .where(
        and(eq(timestamps.id, timestampId), eq(timestamps.userId, user.id)),
      )
      .limit(1);

    if (existingRows.length === 0) {
      return NextResponse.json(
        { error: "Timestamp not found." },
        { status: 404 },
      );
    }

    const existing = existingRows[0];
    const startSeconds = parsed.data.startSeconds ?? existing.startSeconds;
    const endSeconds = parsed.data.endSeconds ?? existing.endSeconds;

    let isOutOfRange = existing.isOutOfRange;
    if (
      parsed.data.startSeconds !== undefined ||
      parsed.data.endSeconds !== undefined
    ) {
      const [vid] = await db
        .select({ durationSeconds: videos.durationSeconds })
        .from(videos)
        .where(eq(videos.id, existing.videoId))
        .limit(1);
      const check = validateTimestampRange(
        startSeconds,
        endSeconds,
        vid?.durationSeconds,
      );
      if (!check.valid) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      isOutOfRange = isTimestampOutOfRange(
        endSeconds,
        vid?.durationSeconds ?? 0,
      );
    }

    const [updated] = await db
      .update(timestamps)
      .set({
        ...(parsed.data.title !== undefined
          ? { title: parsed.data.title }
          : {}),
        ...(parsed.data.description !== undefined
          ? { description: parsed.data.description?.trim() || null }
          : {}),
        startSeconds,
        endSeconds,
        ...(parsed.data.classification !== undefined
          ? { classification: parsed.data.classification }
          : {}),
        ...(parsed.data.status !== undefined
          ? { status: parsed.data.status }
          : {}),
        ...(parsed.data.sortOrder !== undefined
          ? { sortOrder: parsed.data.sortOrder }
          : {}),
        isOutOfRange,
        updatedAt: new Date(),
      })
      .where(
        and(eq(timestamps.id, timestampId), eq(timestamps.userId, user.id)),
      )
      .returning();

    // If updated from an active Learning Day session, update that Learning Day timestamp independently
    if (parsed.data.learningDayId && parsed.data.status) {
      const ownedDay = await db
        .select({ id: learningDays.id })
        .from(learningDays)
        .where(
          and(
            eq(learningDays.id, parsed.data.learningDayId),
            eq(learningDays.userId, user.id),
          ),
        )
        .limit(1);
      if (ownedDay.length > 0) {
        await db
          .update(learningDayTimestamps)
          .set({
            status: parsed.data.status,
            completedAt: parsed.data.status === "completed" ? new Date() : null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(
                learningDayTimestamps.learningDayId,
                parsed.data.learningDayId,
              ),
              eq(learningDayTimestamps.timestampId, timestampId),
            ),
          );
      }
    }

    return NextResponse.json({ timestamp: updated });
  } catch (error) {
    console.error("PATCH /api/timestamps/[timestampId] failed:", error);
    return NextResponse.json(
      { error: "Failed to update timestamp." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ timestampId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { timestampId } = await context.params;
  if (!uuidSchema.safeParse(timestampId).success) {
    return NextResponse.json(
      { error: "Invalid timestamp ID." },
      { status: 400 },
    );
  }

  try {
    const deleted = await db
      .delete(timestamps)
      .where(
        and(eq(timestamps.id, timestampId), eq(timestamps.userId, user.id)),
      )
      .returning({ id: timestamps.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Timestamp not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/timestamps/[timestampId] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete timestamp." },
      { status: 500 },
    );
  }
}
