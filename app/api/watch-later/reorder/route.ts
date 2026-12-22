import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { watchLaterReorderSchema } from "@/src/lib/validation.ts";
import { db } from "@/src/db/index.ts";
import { watchLater } from "@/src/db/schema.ts";

export async function PATCH(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = watchLaterReorderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order payload." },
        { status: 400 },
      );
    }

    await db.transaction(async (tx) => {
      for (let i = 0; i < parsed.data.orderedVideoIds.length; i++) {
        await tx
          .update(watchLater)
          .set({ sortOrder: i })
          .where(
            and(
              eq(watchLater.userId, user.id),
              eq(watchLater.videoId, parsed.data.orderedVideoIds[i]),
            ),
          );
      }
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/watch-later/reorder failed:", error);
    return NextResponse.json(
      { error: "Failed to reorder Watch Later." },
      { status: 500 },
    );
  }
}
