import { NextResponse } from "next/server";
import { ApiError, assertSameOrigin, handle, json, requireUser } from "@/lib/server/api";

const BUCKET = "tenant-docs";
type Ctx = RouteContext<"/api/documents/[id]">;

/**
 * GET /api/documents/:id — opens a document through a short-lived signed URL (60 s).
 * RLS decides who may: the person who uploaded it, or staff.
 */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser();
  const { data: doc } = await supabase.from("tenant_documents").select("storage_path, user_id").eq("id", id).maybeSingle();
  if (!doc) throw new ApiError(404, "not_found");
  // The demo is public: demo staff only open documents of demo accounts
  if (profile.is_demo && doc.user_id !== profile.id) {
    const { data: owner } = await supabase.from("profiles").select("*").eq("id", doc.user_id).maybeSingle();
    if (!owner?.is_demo) throw new ApiError(404, "not_found");
  }
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(doc.storage_path, 60);
  if (error || !data) throw new ApiError(404, "not_found");
  return NextResponse.redirect(data.signedUrl, 303);
});

/** DELETE /api/documents/:id — the person removes one of their documents. */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, user } = await requireUser();
  const { data: doc } = await supabase.from("tenant_documents").select("storage_path, user_id").eq("id", id).maybeSingle();
  if (!doc || doc.user_id !== user.id) throw new ApiError(404, "not_found");
  await supabase.storage.from(BUCKET).remove([doc.storage_path]);
  const { error } = await supabase.from("tenant_documents").delete().eq("id", id);
  if (error) throw new ApiError(400, "delete_failed", error.message);
  return json({ ok: true });
});
