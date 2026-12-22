import { NextResponse } from 'next/server';
import { and, eq, sql } from 'drizzle-orm';
import { requireApiUser } from '@/src/lib/auth-server.ts';
import { activityPingSchema } from '@/src/lib/validation.ts';
import { db } from '@/src/db/index.ts';
import { learningActivity, videos } from '@/src/db/schema.ts';

export async function POST(req: Request) {
  const user = await requireApiUser(req);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const parsed = activityPingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid activity payload.' },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // Deduplicate playback time using (userId, sessionKey) monotonic greatest()
    await db
      .insert(learningActivity)
      .values({
        userId: user.id,
        videoId: d.videoId ?? null,
        timestampId: d.timestampId ?? null,
        learningDayId: d.learningDayId ?? null,
        activityDate: d.activityDate,
        watchedSeconds: d.watchedSeconds,
        completedTimestampsCount: d.completedTimestampsDelta ?? 0,
        sessionKey: d.sessionKey,
        startedAt: d.startedAt ? new Date(d.startedAt) : new Date(),
        endedAt: d.endedAt ? new Date(d.endedAt) : new Date(),
      })
      .onConflictDoUpdate({
        target: [learningActivity.userId, learningActivity.sessionKey],
        set: {
          watchedSeconds: sql`greatest(${learningActivity.watchedSeconds}, ${d.watchedSeconds})`,
          completedTimestampsCount: sql`${learningActivity.completedTimestampsCount} + ${d.completedTimestampsDelta ?? 0}`,
          endedAt: d.endedAt ? new Date(d.endedAt) : new Date(),
        },
      });

    if (d.videoId && d.lastPositionSeconds !== undefined) {
      await db
        .update(videos)
        .set({
          lastPositionSeconds: d.lastPositionSeconds,
          lastWatchedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(videos.id, d.videoId), eq(videos.userId, user.id)));
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('POST /api/activity failed:', error);
    return NextResponse.json({ error: 'Failed to record activity.' }, { status: 500 });
  }
}
