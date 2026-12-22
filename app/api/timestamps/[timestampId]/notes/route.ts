import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, noteSchema } from "@/src/lib/validation.ts";
import { sanitizeNoteHtml } from "@/src/lib/sanitize.ts";
import { db } from "@/src/db/index.ts";
import { timestampNotes, timestamps } from "@/src/db/schema.ts";

export async function GET(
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
    const rows = await db
      .select()
      .from(timestampNotes)
      .where(
        and(
          eq(timestampNotes.userId, user.id),
          eq(timestampNotes.timestampId, timestampId),
        ),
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
    console.error("GET timestamp notes failed:", error);
    return NextResponse.json(
      { error: "Failed to load timestamp notes." },
      { status: 500 },
    );
  }
}

export async function PUT(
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
    const parsed = noteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid note content." },
        { status: 400 },
      );
    }

    const ts = await db
      .select({ id: timestamps.id })
      .from(timestamps)
      .where(
        and(eq(timestamps.id, timestampId), eq(timestamps.userId, user.id)),
      )
      .limit(1);
    if (ts.length === 0) {
      return NextResponse.json(
        { error: "Timestamp not found." },
        { status: 404 },
      );
    }

    const safeHtml = sanitizeNoteHtml(parsed.data.contentHtml);
    const [saved] = await db
      .insert(timestampNotes)
      .values({
        userId: user.id,
        timestampId,
        contentJson: parsed.data.contentJson,
        contentHtml: safeHtml,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: timestampNotes.timestampId,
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
    console.error("PUT timestamp notes failed:", error);
    return NextResponse.json(
      { error: "Failed to save timestamp notes." },
      { status: 500 },
    );
  }
}
