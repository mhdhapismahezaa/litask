import { NextResponse } from "next/server";
import { asc, eq, sql } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { channelSchema } from "@/src/lib/validation.ts";
import { db } from "@/src/db/index.ts";
import { channels, videos } from "@/src/db/schema.ts";

export async function GET(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const rows = await db
      .select({
        id: channels.id,
        name: channels.name,
        url: channels.url,
        profileImageUrl: channels.profileImageUrl,
        createdAt: channels.createdAt,
        videoCount: sql<number>`count(${videos.id})::int`,
      })
      .from(channels)
      .leftJoin(videos, eq(videos.channelId, channels.id))
      .where(eq(channels.userId, user.id))
      .groupBy(channels.id)
      .orderBy(asc(channels.name));

    return NextResponse.json({
      channels: rows.map((r) => ({
        id: r.id,
        name: r.name,
        url: r.url,
        profileImageUrl: r.profileImageUrl,
        videoCount: r.videoCount,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/channels failed:", error);
    return NextResponse.json(
      { error: "Failed to load channels." },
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
    const parsed = channelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid channel data." },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(channels)
      .values({
        userId: user.id,
        name: parsed.data.name,
        url: parsed.data.url,
        profileImageUrl: parsed.data.profileImageUrl,
      })
      .returning();

    return NextResponse.json(
      {
        channel: {
          id: created.id,
          name: created.name,
          url: created.url,
          profileImageUrl: created.profileImageUrl,
          videoCount: 0,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST /api/channels failed:", error);
    return NextResponse.json(
      { error: "Failed to create channel." },
      { status: 500 },
    );
  }
}
