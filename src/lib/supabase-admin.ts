import {
  createClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";

let cachedServerClient: SupabaseClient | null = null;

function getServerSupabaseClient(): SupabaseClient | null {
  const url = process.env["NEXT_PUBLIC_SUPABASE_URL"];
  const key =
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    process.env["NEXT_PUBLIC_SUPABASE_ANON_KEY"];
  if (!url || !key) return null;
  if (!cachedServerClient) {
    cachedServerClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedServerClient;
}

export async function verifySupabaseToken(token: string): Promise<User | null> {
  const client = getServerSupabaseClient();
  if (!client || !token) return null;
  try {
    const { data, error } = await client.auth.getUser(token);
    if (error || !data?.user) return null;
    return data.user;
  } catch (err) {
    console.error("Supabase token verification failed:", err);
    return null;
  }
}
