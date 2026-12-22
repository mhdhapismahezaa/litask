import { NextResponse } from "next/server";
import { and, asc, eq, sql } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { tagSchema } from "@/src/lib/validation.ts";
import { cleanDisplayLabel, normalizeLabel } from "@/src/lib/domain.ts";
import { db } from "@/src/db/index.ts";
import { tags, videoTags } from "@/src/db/schema.ts";

export async function GET(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const rows = await db
      .select({
        id: tags.id,
        name: tags.name,
        color: tags.color,
        createdAt: tags.createdAt,
        videoCount: sql<number>`count(${videoTags.videoId})::int`,
      })
      .from(tags)
      .leftJoin(videoTags, eq(videoTags.tagId, tags.id))
      .where(eq(tags.userId, user.id))
      .groupBy(tags.id)
      .orderBy(asc(tags.name));

    return NextResponse.json({
      tags: rows.map((r) => ({
        id: r.id,
        name: r.name,
        color: r.color,
        videoCount: r.videoCount,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/tags failed:", error);
    return NextResponse.json(
      { error: "Failed to load tags." },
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
    const parsed = tagSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid tag data." },
        { status: 400 },
      );
    }

    const displayName = cleanDisplayLabel(parsed.data.name);
    const normalized = normalizeLabel(displayName);

    // Hybrid tag behavior: if normalized tag already exists, return it instead of failing if requested
    const existing = await db
      .select()
      .from(tags)
      .where(and(eq(tags.userId, user.id), eq(tags.normalizedName, normalized)))
      .limit(1);

    if (existing.length > 0) {
      if (body?.returnExistingIfMatch) {
        return NextResponse.json({
          tag: {
            id: existing[0].id,
            name: existing[0].name,
            color: existing[0].color,
            videoCount: 0,
          },
          existed: true,
        });
      }
      return NextResponse.json(
        { error: "A tag with that name already exists." },
        { status: 409 },
      );
    }

    const [created] = await db
      .insert(tags)
      .values({
        userId: user.id,
        name: displayName,
        normalizedName: normalized,
        color: parsed.data.color,
      })
      .returning();

    return NextResponse.json(
      {
        tag: {
          id: created.id,
          name: created.name,
          color: created.color,
          videoCount: 0,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/tags failed:", error);
    return NextResponse.json(
      { error: "Failed to create tag." },
      { status: 500 },
    );
  }
}
