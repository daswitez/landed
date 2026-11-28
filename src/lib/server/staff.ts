import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { isSupabaseConfigured } from "./env";
import { supabaseForUser } from "./supabase";
import { isViewOnlyEmail, scrubForDemo } from "./demo";

/** The signed-in user for this request (one Supabase check, shared by the page and the panel frame). */
export const currentUser = cache(async () => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await supabaseForUser();
  return (await supabase.auth.getUser()).data.user;
});

/** True for the view-only demo admin (the panel shows a note; the API refuses its writes). */
export const isViewOnly = async () => isViewOnlyEmail((await currentUser())?.email);

export type StaffRole = "agent" | "admin";

/**
 * For panel pages: the signed-in staff member, or a redirect.
 * Signed out → sign in (and back here). Signed in but not staff → their account page.
 * Every query made with the returned client still goes through RLS.
 */
export async function getStaff(lang: Locale, here: string, onlyAdmin = false) {
  if (!isSupabaseConfigured()) redirect(`/${lang}/sign-in`);
  const supabase = await supabaseForUser();
  const user = await currentUser();
  if (!user) redirect(`/${lang}/sign-in?next=${encodeURIComponent(here)}`);
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  const role = profile?.role as string | undefined;
  if (role !== "agent" && role !== "admin") redirect(`/${lang}/account`);
  if (onlyAdmin && role !== "admin") redirect(`/${lang}/panel`);
  const isDemo = Boolean(profile?.is_demo);
  return {
    supabase,
    user,
    profile: { id: profile!.id as string, role: role as StaffRole, name: (profile!.full_name as string | null) ?? user.email ?? "", isDemo },
    /** Pass data for the browser through this: masks real people's details for demo accounts. */
    show: <T,>(data: T): T => (isDemo ? scrubForDemo(data) : data),
  };
}
