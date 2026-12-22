import { NextResponse } from "next/server";
import { and, asc, eq, sql } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema } from "@/src/lib/validation.ts";
import { db } from "@/src/db/index.ts";
import { videos, watchLater } from "@/src/db/schema.ts";
import { getEnrichedVideosForUser } from "@/src/db/litask-data.ts";

export async function GET(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const wlRows = await db
      .select({
        id: watchLater.id,
        videoId: watchLater.videoId,
        sortOrder: watchLater.sortOrder,
        addedAt: watchLater.addedAt,
      })
      .from(watchLater)
      .where(eq(watchLater.userId, user.id))
      .orderBy(asc(watchLater.sortOrder));

    if (wlRows.length === 0) return NextResponse.json({ items: [] });

    const allVideos = await getEnrichedVideosForUser(user.id);
    const byId = new Map(allVideos.map((v) => [v.id, v]));

    const items = wlRows
      .map((wl) => {
        const video = byId.get(wl.videoId);
        if (!video) return null;
        return {
          ...video,
          watchLaterId: wl.id,
          sortOrder: wl.sortOrder,
          watchLaterAddedAt: wl.addedAt.toISOString(),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET /api/watch-later failed:", error);
    return NextResponse.json(
      { error: "Failed to load Watch Later." },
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
    const parsed = uuidSchema.safeParse(body?.videoId);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid video ID." }, { status: 400 });
    }
    const videoId = parsed.data;

    const vid = await db
      .select({ id: videos.id })
      .from(videos)
      .where(and(eq(videos.id, videoId), eq(videos.userId, user.id)))
      .limit(1);
    if (vid.length === 0) {
      return NextResponse.json({ error: "Video not found." }, { status: 404 });
    }

    const existing = await db
      .select({ id: watchLater.id })
      .from(watchLater)
      .where(
        and(eq(watchLater.userId, user.id), eq(watchLater.videoId, videoId)),
      )
      .limit(1);
    if (existing.length > 0) {
      return NextResponse.json({ ok: true, alreadyExists: true });
    }

    await db.transaction(async (tx) => {
      // Shift existing items down so newly added item appears at the top (sortOrder = 0)
      await tx
        .update(watchLater)
        .set({ sortOrder: sql`${watchLater.sortOrder} + 1` })
        .where(eq(watchLater.userId, user.id));

      await tx.insert(watchLater).values({
        userId: user.id,
        videoId,
        sortOrder: 0,
      });
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("POST /api/watch-later failed:", error);
    return NextResponse.json(
      { error: "Failed to add to Watch Later." },
      { status: 500 },
    );
  }
}
