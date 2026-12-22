import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, tagSchema } from "@/src/lib/validation.ts";
import { cleanDisplayLabel, normalizeLabel } from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import { tags } from "@/src/db/schema.ts";
import { getEnrichedVideosForUser } from "@/src/db/litask-data.ts";

export async function GET(
  req: Request,
  context: { params: Promise<{ tagId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tagId } = await context.params;
  if (!uuidSchema.safeParse(tagId).success) {
    return NextResponse.json({ error: "Invalid tag ID." }, { status: 400 });
  }

  try {
    const rows = await db
      .select()
      .from(tags)
      .where(and(eq(tags.id, tagId), eq(tags.userId, user.id)))
      .limit(1);
    if (rows.length === 0)
      return NextResponse.json({ error: "Tag not found." }, { status: 404 });

    const tagVideos = await getEnrichedVideosForUser(user.id, { tagId });
    return NextResponse.json({
      tag: {
        id: rows[0].id,
        name: rows[0].name,
        color: rows[0].color,
        videoCount: tagVideos.length,
        createdAt: rows[0].createdAt.toISOString(),
      },
      videos: tagVideos,
    });
  } catch (error) {
    console.error("GET /api/tags/[tagId] failed:", error);
    return NextResponse.json({ error: "Failed to load tag." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ tagId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tagId } = await context.params;
  if (!uuidSchema.safeParse(tagId).success) {
    return NextResponse.json({ error: "Invalid tag ID." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = tagSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid tag data." },
        { status: 400 },
      );
    }

    const displayName = cleanDisplayLabel(parsed.data.name);
    const [updated] = await db
      .update(tags)
      .set({
        name: displayName,
        normalizedName: normalizeLabel(displayName),
        color: parsed.data.color,
        updatedAt: new Date(),
      })
      .where(and(eq(tags.id, tagId), eq(tags.userId, user.id)))
      .returning();

    if (!updated)
      return NextResponse.json({ error: "Tag not found." }, { status: 404 });
    return NextResponse.json({ tag: updated });
  } catch (error: unknown) {
    const pgErr = error as { code?: string; cause?: { code?: string } };
    if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
      return NextResponse.json(
        { error: "A tag with that name already exists." },
        { status: 409 },
      );
    }
    console.error("PATCH /api/tags/[tagId] failed:", error);
    return NextResponse.json(
      { error: "Failed to update tag." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ tagId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { tagId } = await context.params;
  if (!uuidSchema.safeParse(tagId).success) {
    return NextResponse.json({ error: "Invalid tag ID." }, { status: 400 });
  }

  try {
    const deleted = await db
      .delete(tags)
      .where(and(eq(tags.id, tagId), eq(tags.userId, user.id)))
      .returning({ id: tags.id });

    if (deleted.length === 0)
      return NextResponse.json({ error: "Tag not found." }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/tags/[tagId] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete tag." },
      { status: 500 },
    );
  }
}
