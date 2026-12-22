import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, categorySchema } from "@/src/lib/validation.ts";
import { cleanDisplayLabel, normalizeLabel } from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import { categories } from "@/src/db/schema.ts";
import { getEnrichedVideosForUser } from "@/src/db/litask-data.ts";

export async function GET(
  req: Request,
  context: { params: Promise<{ categoryId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { categoryId } = await context.params;
  if (!uuidSchema.safeParse(categoryId).success) {
    return NextResponse.json(
      { error: "Invalid category ID." },
      { status: 400 },
    );
  }

  try {
    const rows = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.userId, user.id)))
      .limit(1);
    if (rows.length === 0)
      return NextResponse.json(
        { error: "Category not found." },
        { status: 404 },
      );

    const catVideos = await getEnrichedVideosForUser(user.id, { categoryId });
    return NextResponse.json({
      category: {
        id: rows[0].id,
        name: rows[0].name,
        color: rows[0].color,
        videoCount: catVideos.length,
        createdAt: rows[0].createdAt.toISOString(),
      },
      videos: catVideos,
    });
  } catch (error) {
    console.error("GET /api/categories/[categoryId] failed:", error);
    return NextResponse.json(
      { error: "Failed to load category." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ categoryId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { categoryId } = await context.params;
  if (!uuidSchema.safeParse(categoryId).success) {
    return NextResponse.json(
      { error: "Invalid category ID." },
      { status: 400 },
    );
  }

  try {
    const body = await req.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid category data." },
        { status: 400 },
      );
    }

    const displayName = cleanDisplayLabel(parsed.data.name);
    const [updated] = await db
      .update(categories)
      .set({
        name: displayName,
        normalizedName: normalizeLabel(displayName),
        color: parsed.data.color,
        updatedAt: new Date(),
      })
      .where(and(eq(categories.id, categoryId), eq(categories.userId, user.id)))
      .returning();

    if (!updated)
      return NextResponse.json(
        { error: "Category not found." },
        { status: 404 },
      );
    return NextResponse.json({ category: updated });
  } catch (error: unknown) {
    const pgErr = error as { code?: string; cause?: { code?: string } };
    if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
      return NextResponse.json(
        { error: "A category with that name already exists." },
        { status: 409 },
      );
    }
    console.error("PATCH /api/categories/[categoryId] failed:", error);
    return NextResponse.json(
      { error: "Failed to update category." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ categoryId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { categoryId } = await context.params;
  if (!uuidSchema.safeParse(categoryId).success) {
    return NextResponse.json(
      { error: "Invalid category ID." },
      { status: 400 },
    );
  }

  try {
    const deleted = await db
      .delete(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.userId, user.id)))
      .returning({ id: categories.id });

    if (deleted.length === 0)
      return NextResponse.json(
        { error: "Category not found." },
        { status: 404 },
      );
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/categories/[categoryId] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete category." },
      { status: 500 },
    );
  }
}
