import { json } from "@/lib/server/api";
import { isSupabaseConfigured } from "@/lib/server/env";
import { supabaseForUser } from "@/lib/server/supabase";

/** GET /api/auth/session — who is signed in, or { user: null }. Used by the header. */
export async function GET() {
  if (!isSupabaseConfigured()) return json({ user: null });
  const supabase = await supabaseForUser();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return json({ user: null });
  const { data: profile } = await supabase.from("profiles").select("full_name, role").eq("id", user.id).single();
  return json({ user: { name: profile?.full_name ?? user.email, role: profile?.role ?? "tenant" } });
}
