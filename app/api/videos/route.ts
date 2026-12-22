import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { extractYouTubeVideoId } from "@/src/lib/domain.ts";
import { addVideoSchema } from "@/src/lib/validation.ts";
import { db } from "@/src/db/index.ts";
import {
  categories,
  channels,
  tags,
  videoTags,
  videos,
} from "@/src/db/schema.ts";
import { getEnrichedVideosForUser } from "@/src/db/litask-data.ts";

export async function GET(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const url = new URL(req.url);
    const items = await getEnrichedVideosForUser(user.id, {
      search: url.searchParams.get("search") ?? undefined,
      categoryId: url.searchParams.get("categoryId") ?? undefined,
      channelId: url.searchParams.get("channelId") ?? undefined,
      tagId: url.searchParams.get("tagId") ?? undefined,
      progress: url.searchParams.get("progress") ?? undefined,
      classification: url.searchParams.get("classification") ?? undefined,
      hasNotes: url.searchParams.get("hasNotes") ?? undefined,
      dateAdded: url.searchParams.get("dateAdded") ?? undefined,
      sort: url.searchParams.get("sort") ?? undefined,
    });
    return NextResponse.json({ videos: items });
  } catch (error) {
    console.error("GET /api/videos failed:", error);
    return NextResponse.json(
      { error: "Failed to load library videos." },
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
    const parsed = addVideoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid video data." },
        { status: 400 },
      );
    }

    const ytId = extractYouTubeVideoId(parsed.data.youtubeUrl);
    if (!ytId) {
      return NextResponse.json(
        { error: "Invalid YouTube URL." },
        { status: 400 },
      );
    }

    const existing = await db
      .select({
        id: videos.id,
        originalTitle: videos.originalTitle,
        customTitle: videos.customTitle,
      })
      .from(videos)
      .where(and(eq(videos.userId, user.id), eq(videos.youtubeVideoId, ytId)))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        {
          duplicate: true,
          existingVideo: {
            id: existing[0].id,
            title: existing[0].customTitle?.trim() || existing[0].originalTitle,
          },
          error: "This YouTube video is already in your Library.",
        },
        { status: 409 },
      );
    }

    const channelId = parsed.data.channelId || null;
    const categoryId = parsed.data.categoryId || null;

    if (channelId) {
      const ch = await db
        .select({ id: channels.id })
        .from(channels)
        .where(and(eq(channels.id, channelId), eq(channels.userId, user.id)))
        .limit(1);
      if (ch.length === 0) {
        return NextResponse.json(
          { error: "Selected channel was not found." },
          { status: 400 },
        );
      }
    }

    if (categoryId) {
      const cat = await db
        .select({ id: categories.id })
        .from(categories)
        .where(
          and(eq(categories.id, categoryId), eq(categories.userId, user.id)),
        )
        .limit(1);
      if (cat.length === 0) {
        return NextResponse.json(
          { error: "Selected category was not found." },
          { status: 400 },
        );
      }
    }

    const uniqueTagIds = [...new Set(parsed.data.tagIds)];
    let validTagIds: string[] = [];
    if (uniqueTagIds.length > 0) {
      const foundTags = await db
        .select({ id: tags.id })
        .from(tags)
        .where(and(eq(tags.userId, user.id), inArray(tags.id, uniqueTagIds)));
      validTagIds = foundTags.map((t) => t.id);
    }

    const created = await db.transaction(async (tx) => {
      const [videoRow] = await tx
        .insert(videos)
        .values({
          userId: user.id,
          youtubeVideoId: ytId,
          originalTitle: parsed.data.originalTitle,
          customTitle: parsed.data.customTitle?.trim() || null,
          youtubeChannelName: parsed.data.youtubeChannelName?.trim() || null,
          thumbnailUrl:
            parsed.data.thumbnailUrl ||
            `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
          durationSeconds: parsed.data.durationSeconds,
          channelId,
          categoryId,
        })
        .returning();

      if (validTagIds.length > 0) {
        await tx
          .insert(videoTags)
          .values(
            validTagIds.map((tagId) => ({ videoId: videoRow.id, tagId })),
          );
      }

      return videoRow;
    });

    const [enriched] = await getEnrichedVideosForUser(user.id, {
      videoId: created.id,
    });
    return NextResponse.json({ video: enriched }, { status: 201 });
  } catch (error: unknown) {
    const pgErr = error as { code?: string; cause?: { code?: string } };
    if (pgErr?.code === "23505" || pgErr?.cause?.code === "23505") {
      return NextResponse.json(
        {
          duplicate: true,
          error: "This YouTube video is already in your Library.",
        },
        { status: 409 },
      );
    }
    console.error("POST /api/videos failed:", error);
    return NextResponse.json(
      { error: "Failed to save video." },
      { status: 500 },
    );
  }
}
