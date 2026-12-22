import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, channelSchema } from "@/src/lib/validation.ts";
import { db } from "@/src/db/index.ts";
import { channels } from "@/src/db/schema.ts";
import { getEnrichedVideosForUser } from "@/src/db/litask-data.ts";

export async function GET(
  req: Request,
  context: { params: Promise<{ channelId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { channelId } = await context.params;
  if (!uuidSchema.safeParse(channelId).success) {
    return NextResponse.json({ error: "Invalid channel ID." }, { status: 400 });
  }

  try {
    const rows = await db
      .select()
      .from(channels)
      .where(and(eq(channels.id, channelId), eq(channels.userId, user.id)))
      .limit(1);
    if (rows.length === 0)
      return NextResponse.json(
        { error: "Channel not found." },
        { status: 404 },
      );

    const channelVideos = await getEnrichedVideosForUser(user.id, {
      channelId,
    });
    return NextResponse.json({
      channel: {
        id: rows[0].id,
        name: rows[0].name,
        url: rows[0].url,
        profileImageUrl: rows[0].profileImageUrl,
        videoCount: channelVideos.length,
        createdAt: rows[0].createdAt.toISOString(),
      },
      videos: channelVideos,
    });
  } catch (error) {
    console.error("GET /api/channels/[channelId] failed:", error);
    return NextResponse.json(
      { error: "Failed to load channel." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ channelId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { channelId } = await context.params;
  if (!uuidSchema.safeParse(channelId).success) {
    return NextResponse.json({ error: "Invalid channel ID." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const parsed = channelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid channel data." },
        { status: 400 },
      );
    }

    const [updated] = await db
      .update(channels)
      .set({
        name: parsed.data.name,
        url: parsed.data.url,
        profileImageUrl: parsed.data.profileImageUrl,
        updatedAt: new Date(),
      })
      .where(and(eq(channels.id, channelId), eq(channels.userId, user.id)))
      .returning();

    if (!updated)
      return NextResponse.json(
        { error: "Channel not found." },
        { status: 404 },
      );
    return NextResponse.json({ channel: updated });
  } catch (error) {
    console.error("PATCH /api/channels/[channelId] failed:", error);
    return NextResponse.json(
      { error: "Failed to update channel." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ channelId: string }> },
) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { channelId } = await context.params;
  if (!uuidSchema.safeParse(channelId).success) {
    return NextResponse.json({ error: "Invalid channel ID." }, { status: 400 });
  }

  try {
    const deleted = await db
      .delete(channels)
      .where(and(eq(channels.id, channelId), eq(channels.userId, user.id)))
      .returning({ id: channels.id });

    if (deleted.length === 0)
      return NextResponse.json(
        { error: "Channel not found." },
        { status: 404 },
      );
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/channels/[channelId] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete channel." },
      { status: 500 },
    );
  }
}
