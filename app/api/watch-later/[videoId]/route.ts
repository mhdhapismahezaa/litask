import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { uuidSchema } from "@/src/lib/validation.ts";
import { db } from "@/src/db/index.ts";
import { watchLater } from "@/src/db/schema.ts";

export async function DELETE(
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
    await db
      .delete(watchLater)
      .where(
        and(eq(watchLater.userId, user.id), eq(watchLater.videoId, videoId)),
      );
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/watch-later/[videoId] failed:", error);
    return NextResponse.json(
      { error: "Failed to remove from Watch Later." },
      { status: 500 },
    );
  }
}
