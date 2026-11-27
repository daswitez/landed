import { ApiError, handle, json, requireUser } from "@/lib/server/api";

/** GET /api/admin/users — every account with its email and role (admins only). */
export const GET = handle(async () => {
  const { supabase } = await requireUser("admin");
  const { data, error } = await supabase.rpc("admin_list_users");
  if (error) throw new ApiError(500, "query_failed", error.message);
  return json({ data });
});
