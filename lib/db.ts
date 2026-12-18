import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { authorized } from "./validation";
export function database(token?: string) {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !key.startsWith("sb_publishable_")) return null;
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: token ? { Authorization: "Bearer " + token } : {},
      fetch: (url, init) =>
        fetch(url, {
          ...init,
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        }),
    },
  });
}
export async function owner() {
  const token = (await cookies()).get("apex-access")?.value;
  if (!token) return null;
  const db = database(token);
  if (!db) return null;
  const { data, error } = await db.auth.getUser(token);
  return !error && authorized(data.user) ? db : null;
}
