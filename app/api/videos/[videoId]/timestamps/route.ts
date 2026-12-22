import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, createTimestampSchema } from "@/src/lib/validation.ts";
import { validateTimestampRange } from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import { timestamps, videos } from "@/src/db/schema.ts";

export async function POST(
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
    const parsed = createTimestampSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid timestamp data." },
        { status: 400 },
      );
    }

    const vidRows = await db
      .select({ id: videos.id, durationSeconds: videos.durationSeconds })
      .from(videos)
      .where(and(eq(videos.id, videoId), eq(videos.userId, user.id)))
      .limit(1);

    if (vidRows.length === 0) {
      return NextResponse.json({ error: "Video not found." }, { status: 404 });
    }

    const rangeCheck = validateTimestampRange(
      parsed.data.startSeconds,
      parsed.data.endSeconds,
      vidRows[0].durationSeconds,
    );
    if (!rangeCheck.valid) {
      return NextResponse.json({ error: rangeCheck.error }, { status: 400 });
    }

    const [{ maxOrder }] = await db
      .select({
        maxOrder: sql<number>`coalesce(max(${timestamps.sortOrder}), -1)::int`,
      })
      .from(timestamps)
      .where(
        and(eq(timestamps.userId, user.id), eq(timestamps.videoId, videoId)),
      );

    const [created] = await db
      .insert(timestamps)
      .values({
        userId: user.id,
        videoId,
        title: parsed.data.title,
        description: parsed.data.description?.trim() || null,
        startSeconds: parsed.data.startSeconds,
        endSeconds: parsed.data.endSeconds,
        classification: parsed.data.classification,
        status: parsed.data.status,
        sortOrder: (maxOrder ?? -1) + 1,
        isOutOfRange: false,
      })
      .returning();

    return NextResponse.json({ timestamp: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/videos/[videoId]/timestamps failed:", error);
    return NextResponse.json(
      { error: "Failed to create timestamp." },
      { status: 500 },
    );
  }
}
