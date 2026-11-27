import { ApiError, assertSameOrigin, forbidDemo, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { imageUpdateSchema } from "@/lib/server/schemas";
import { refreshListings } from "@/lib/server/listings-cache";

type Ctx = RouteContext<"/api/properties/[id]/images/[imageId]">;

/** PATCH — make a photo the cover, or edit its alt text. */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { id, imageId } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, imageUpdateSchema);

  if (b.alt) {
    const { data: img } = await supabase.from("property_images").select("alt").eq("id", imageId).eq("property_id", id).single();
    if (!img) throw new ApiError(404, "not_found");
    const { error } = await supabase
      .from("property_images")
      .update({ alt: { ...(img.alt as object), ...b.alt } })
      .eq("id", imageId);
    if (error) throw new ApiError(400, "update_failed", error.message);
  }
  if (b.cover) {
    const { data: all, error } = await supabase
      .from("property_images")
      .select("id")
      .eq("property_id", id)
      .order("sort_order");
    if (error || !all?.some((r) => r.id === imageId)) throw new ApiError(404, "not_found");
    const ordered = [imageId, ...all.map((r) => r.id).filter((x) => x !== imageId)];
    for (const [i, rowId] of ordered.entries()) {
      await supabase.from("property_images").update({ sort_order: i }).eq("id", rowId);
    }
  }
  await logActivity(supabase, profile.id, "property", id, b.cover ? "cover" : "photo_edited");
  refreshListings();
  return json({ ok: true });
});

/** DELETE — remove the photo from the listing and from Storage. */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { id, imageId } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  forbidDemo(profile);
  const { data: img } = await supabase
    .from("property_images")
    .select("storage_path")
    .eq("id", imageId)
    .eq("property_id", id)
    .single();
  if (!img) throw new ApiError(404, "not_found");
  const { error } = await supabase.from("property_images").delete().eq("id", imageId);
  if (error) throw new ApiError(400, "delete_failed", error.message);
  await supabase.storage.from("property-photos").remove([img.storage_path]);
  await logActivity(supabase, profile.id, "property", id, "photo_removed");
  refreshListings();
  return json({ ok: true });
});
