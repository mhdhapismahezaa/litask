import { eq } from 'drizzle-orm';
import { verifySupabaseToken } from './supabase-admin.ts';
import { db } from '../db/index.ts';
import { users, userPreferences } from '../db/schema.ts';

export interface AuthenticatedUser {
  id: string;
  uid: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
  timezone: string;
}

export async function getOrCreateDbUser(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  avatarUrl?: string | null;
}): Promise<AuthenticatedUser> {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing.length > 0) {
      const row = existing[0];
      return {
        id: row.id,
        uid: row.uid,
        email: row.email,
        displayName: row.displayName,
        avatarUrl: row.avatarUrl,
        timezone: row.timezone,
      };
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName ?? null,
        avatarUrl: params.avatarUrl ?? null,
        timezone: 'UTC',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: params.email, updatedAt: new Date() },
      })
      .returning();

    const row = inserted[0];
    await db
      .insert(userPreferences)
      .values({ userId: row.id })
      .onConflictDoNothing({ target: userPreferences.userId });

    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      timezone: row.timezone,
    };
  } catch (error) {
    console.error('Database user sync failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function requireApiUser(req: Request): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return null;
  }
  try {
    const supabaseUser = await verifySupabaseToken(token);
    if (!supabaseUser) {
      return null;
    }
    const meta = (supabaseUser.user_metadata ?? {}) as Record<string, unknown>;
    const displayName =
      typeof meta['full_name'] === 'string'
        ? meta['full_name']
        : typeof meta['name'] === 'string'
          ? meta['name']
          : null;
    const avatarUrl =
      typeof meta['avatar_url'] === 'string'
        ? meta['avatar_url']
        : typeof meta['picture'] === 'string'
          ? meta['picture']
          : null;

    return await getOrCreateDbUser({
      uid: supabaseUser.id,
      email: supabaseUser.email ?? '',
      displayName,
      avatarUrl,
    });
  } catch (error) {
    console.error('Token verification failed:', error);
    return null;
  }
}
