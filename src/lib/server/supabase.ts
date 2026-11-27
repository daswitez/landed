import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

/**
 * Supabase client acting as the signed-in user (session in httpOnly cookies).
 * Row Level Security applies to every query made with it.
 */
export async function supabaseForUser() {
  // The auth client compares token expiry with Date.now(): it must never run while
  // Next prerenders a page, only at request time (Cache Components).
  await connection();
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) {
            cookieStore.set(name, value, { ...options, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
          }
        } catch {
          // Server Components cannot set cookies; route handlers refresh the session instead.
        }
      },
    },
  });
}

/**
 * Service-role client: bypasses RLS. Only for server-side jobs that have already
 * validated their input (e.g. the public owner request form). Never return it to callers.
 */
export function supabaseAdmin() {
  return createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
