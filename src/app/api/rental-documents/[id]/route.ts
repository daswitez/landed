import { NextResponse } from "next/server";
import { ApiError, assertSameOrigin, forbidDemo, handle, json, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { supabaseAdmin } from "@/lib/server/supabase";
import { isServiceRoleConfigured } from "@/lib/server/env";

const BUCKET = "tenant-docs";
type Ctx = RouteContext<"/api/rental-documents/[id]">;

/**
 * GET /api/rental-documents/:id — opens a rental document (60-second signed link).
 * RLS decides who may read the row: staff, or the tenant of that rental (by account or email).
 */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const { supabase } = await requireUser();
  const { data: doc } = await supabase.from("rental_documents").select("storage_path").eq("id", id).maybeSingle();
  if (!doc) throw new ApiError(404, "not_found");
  // Tenants can't sign files in the rentals/ folder themselves: the row check above is the gate
  const client = isServiceRoleConfigured() ? supabaseAdmin() : supabase;
  const { data, error } = await client.storage.from(BUCKET).createSignedUrl(doc.storage_path, 60);
  if (error || !data) throw new ApiError(404, "not_found");
  return NextResponse.redirect(data.signedUrl, 303);
});

/** DELETE /api/rental-documents/:id — staff remove a document from a rental. */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  forbidDemo(profile);
  const { data: doc } = await supabase.from("rental_documents").select("storage_path, rental_id").eq("id", id).maybeSingle();
  if (!doc) throw new ApiError(404, "not_found");
  const { error } = await supabase.from("rental_documents").delete().eq("id", id);
  if (error) throw new ApiError(400, "delete_failed", error.message);
  await supabase.storage.from(BUCKET).remove([doc.storage_path]);
  await logActivity(supabase, profile.id, "rental", doc.rental_id, "document_removed");
  return json({ ok: true });
});
