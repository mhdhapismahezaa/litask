import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, noteSchema } from "@/src/lib/validation.ts";
import { sanitizeNoteHtml } from "@/src/lib/sanitize.ts";
import { db } from "@/src/db/index.ts";
import { videoNotes, videos } from "@/src/db/schema.ts";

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
    const rows = await db
      .select()
      .from(videoNotes)
      .where(
        and(eq(videoNotes.userId, user.id), eq(videoNotes.videoId, videoId)),
      )
      .limit(1);

    return NextResponse.json({
      note: rows[0]
        ? {
            contentJson: rows[0].contentJson,
            contentHtml: rows[0].contentHtml,
            updatedAt: rows[0].updatedAt.toISOString(),
          }
        : null,
    });
  } catch (error) {
    console.error("GET video notes failed:", error);
    return NextResponse.json(
      { error: "Failed to load video notes." },
      { status: 500 },
    );
  }
}

export async function PUT(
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
    const parsed = noteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid note content." },
        { status: 400 },
      );
    }

    const vid = await db
      .select({ id: videos.id })
      .from(videos)
      .where(and(eq(videos.id, videoId), eq(videos.userId, user.id)))
      .limit(1);
    if (vid.length === 0) {
      return NextResponse.json({ error: "Video not found." }, { status: 404 });
    }

    const safeHtml = sanitizeNoteHtml(parsed.data.contentHtml);
    const [saved] = await db
      .insert(videoNotes)
      .values({
        userId: user.id,
        videoId,
        contentJson: parsed.data.contentJson,
        contentHtml: safeHtml,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: videoNotes.videoId,
        set: {
          contentJson: parsed.data.contentJson,
          contentHtml: safeHtml,
          updatedAt: new Date(),
        },
      })
      .returning();

    return NextResponse.json({
      note: {
        contentJson: saved.contentJson,
        contentHtml: saved.contentHtml,
        updatedAt: saved.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("PUT video notes failed:", error);
    return NextResponse.json(
      { error: "Failed to save video notes." },
      { status: 500 },
    );
  }
}
