import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import {
  uuidSchema,
  updateScheduleTimestampSchema,
} from "@/src/lib/validation.ts";
import { db } from "@/src/db/index.ts";
import { learningDayTimestamps, learningDays } from "@/src/db/schema.ts";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ scheduleId: string; itemId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { scheduleId, itemId } = await context.params;
  if (
    !uuidSchema.safeParse(scheduleId).success ||
    !uuidSchema.safeParse(itemId).success
  ) {
    return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = updateScheduleTimestampSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    const owned = await db
      .select({ id: learningDays.id })
      .from(learningDays)
      .where(
        and(eq(learningDays.id, scheduleId), eq(learningDays.userId, user.id)),
      )
      .limit(1);

    if (owned.length === 0) {
      return NextResponse.json(
        { error: "Learning day not found." },
        { status: 404 },
      );
    }

    const [updated] = await db
      .update(learningDayTimestamps)
      .set({
        status: parsed.data.status,
        completedAt: parsed.data.status === "completed" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(learningDayTimestamps.id, itemId),
          eq(learningDayTimestamps.learningDayId, scheduleId),
        ),
      )
      .returning();

    if (!updated)
      return NextResponse.json(
        { error: "Schedule item not found." },
        { status: 404 },
      );
    return NextResponse.json({ item: updated });
  } catch (error) {
    console.error("PATCH schedule timestamp status failed:", error);
    return NextResponse.json(
      { error: "Failed to update schedule item." },
      { status: 500 },
    );
  }
}
