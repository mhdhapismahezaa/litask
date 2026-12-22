import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { requireApiUser } from "@/src/lib/auth-server.ts";
import { db } from "@/src/db/index.ts";
import { userPreferences, users } from "@/src/db/schema.ts";
import { preferencesSchema } from "@/src/lib/validation.ts";

export async function GET(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const rows = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, user.id))
      .limit(1);
    const pref = rows[0];
    return NextResponse.json({
      sidebarCollapsed: pref?.sidebarCollapsed ?? false,
      libraryView: pref?.libraryView ?? "grid",
      categoryView: pref?.categoryView ?? "grid",
      channelView: pref?.channelView ?? "grid",
      watchLaterView: pref?.watchLaterView ?? "grid",
      defaultTargetMinutes: pref?.defaultTargetMinutes ?? 120,
      timezone: user.timezone,
      displayName: user.displayName,
      email: user.email,
      avatarUrl: user.avatarUrl,
    });
  } catch (error) {
    console.error("GET /api/preferences failed:", error);
    return NextResponse.json(
      { error: "Failed to load preferences." },
      { status: 500 },
    );
  }
}

export async function PATCH(req: Request) {
  const user = await requireApiUser(req);
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = preferencesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 },
      );
    }

    const { timezone, displayName, ...prefFields } = parsed.data;

    if (timezone !== undefined || displayName !== undefined) {
      await db
        .update(users)
        .set({
          ...(timezone !== undefined ? { timezone } : {}),
          ...(displayName !== undefined ? { displayName } : {}),
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));
    }

    if (Object.keys(prefFields).length > 0) {
      await db
        .insert(userPreferences)
        .values({
          userId: user.id,
          ...prefFields,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: userPreferences.userId,
          set: { ...prefFields, updatedAt: new Date() },
        });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/preferences failed:", error);
    return NextResponse.json(
      { error: "Failed to update preferences." },
      { status: 500 },
    );
  }
}
