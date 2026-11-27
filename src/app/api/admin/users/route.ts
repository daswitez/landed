import { ApiError, handle, json, requireUser } from "@/lib/server/api";
import { scrubForDemo } from "@/lib/server/demo";

/** GET /api/admin/users — every account with its email and role (admins only). */
export const GET = handle(async () => {
  const { supabase, profile } = await requireUser("admin");
  const { data, error } = await supabase.rpc("admin_list_users");
  if (error) throw new ApiError(500, "query_failed", error.message);
  return json({ data: profile.is_demo ? scrubForDemo(data) : data });
});
