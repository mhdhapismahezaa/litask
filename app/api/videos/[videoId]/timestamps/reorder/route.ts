import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema, reorderTimestampsSchema } from "@/src/lib/validation.ts";
import { db } from "@/src/db/index.ts";
import { timestamps } from "@/src/db/schema.ts";

export async function PATCH(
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
    const parsed = reorderTimestampsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid reorder list." },
        { status: 400 },
      );
    }

    await db.transaction(async (tx) => {
      for (let i = 0; i < parsed.data.orderedIds.length; i++) {
        await tx
          .update(timestamps)
          .set({ sortOrder: i, updatedAt: new Date() })
          .where(
            and(
              eq(timestamps.id, parsed.data.orderedIds[i]),
              eq(timestamps.videoId, videoId),
              eq(timestamps.userId, user.id),
            ),
          );
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH reorder timestamps failed:", error);
    return NextResponse.json(
      { error: "Failed to reorder timestamps." },
      { status: 500 },
    );
  }
}
