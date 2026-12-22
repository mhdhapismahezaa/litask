import { NextResponse } from "next/server";
import { asc, eq, sql } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { categorySchema } from "@/src/lib/validation.ts";
import { cleanDisplayLabel, normalizeLabel } from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import { categories, videos } from "@/src/db/schema.ts";

export async function GET(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const rows = await db
      .select({
        id: categories.id,
        name: categories.name,
        color: categories.color,
        createdAt: categories.createdAt,
        videoCount: sql<number>`count(${videos.id})::int`,
      })
      .from(categories)
      .leftJoin(videos, eq(videos.categoryId, categories.id))
      .where(eq(categories.userId, user.id))
      .groupBy(categories.id)
      .orderBy(asc(categories.name));

    return NextResponse.json({
      categories: rows.map((r) => ({
        id: r.id,
        name: r.name,
        color: r.color,
        videoCount: r.videoCount,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/categories failed:", error);
    return NextResponse.json(
      { error: "Failed to load categories." },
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
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid category data." },
        { status: 400 },
      );
    }

    const displayName = cleanDisplayLabel(parsed.data.name);
    const normalized = normalizeLabel(displayName);

    const [created] = await db
      .insert(categories)
      .values({
        userId: user.id,
        name: displayName,
        normalizedName: normalized,
        color: parsed.data.color,
      })
      .returning();

    return NextResponse.json(
      {
        category: {
          id: created.id,
          name: created.name,
          color: created.color,
          videoCount: 0,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    const pgErr = error as { code?: string; cause?: { code?: string } };
    if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
      return NextResponse.json(
        { error: "A category with that name already exists." },
        { status: 409 },
      );
    }
    console.error("POST /api/categories failed:", error);
    return NextResponse.json(
      { error: "Failed to create category." },
      { status: 500 },
    );
  }
}
