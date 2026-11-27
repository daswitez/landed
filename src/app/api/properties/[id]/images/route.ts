import sharp from "sharp";
import { logActivity } from "@/lib/server/activity";
import { ApiError, assertSameOrigin, handle, json, requireUser } from "@/lib/server/api";
import { refreshListings } from "@/lib/server/listings-cache";

const BUCKET = "property-photos";
const MAX_BYTES = 15 * 1024 * 1024; // phone photos before conversion
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "image/avif"];

/**
 * POST /api/properties/:id/images — staff upload visit photos (multipart, field "files").
 * Every photo is turned into a 2000px WebP on the server, stored in Storage and listed
 * after the existing ones. Storage RLS also requires staff, so this runs as the user.
 */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/properties/[id]/images">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");

  const { data: property, error: propErr } = await supabase.from("properties").select("id, slug").eq("id", id).single();
  if (propErr || !property) throw new ApiError(404, "not_found");

  const form = await req.formData().catch(() => null);
  const files = (form?.getAll("files") ?? []).filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new ApiError(400, "no_files");
  if (files.length > 20) throw new ApiError(400, "too_many_files");

  const { count } = await supabase.from("property_images").select("id", { count: "exact", head: true }).eq("property_id", id);
  let order = count ?? 0;
  const takenOn = typeof form?.get("takenOn") === "string" ? (form.get("takenOn") as string) || null : null;

  const added = [];
  for (const file of files) {
    if (file.size > MAX_BYTES) throw new ApiError(413, "file_too_large", file.name);
    if (file.type && !ACCEPTED.includes(file.type)) throw new ApiError(415, "unsupported_type", file.name);
    let webp: Buffer;
    try {
      webp = await sharp(Buffer.from(await file.arrayBuffer()))
        .rotate() // respect the phone's orientation, then drop EXIF (and its GPS)
        .resize({ width: 2000, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new ApiError(415, "unreadable_image", file.name);
    }
    const path = `properties/${property.slug}/${crypto.randomUUID()}.webp`;
    const { error: upErr } = await supabase.storage
      .from(BUCKET)
      .upload(path, webp, { contentType: "image/webp", cacheControl: "31536000" });
    if (upErr) throw new ApiError(400, "upload_failed", upErr.message);
    const { data: row, error } = await supabase
      .from("property_images")
      .insert({ property_id: id, storage_path: path, sort_order: order++, taken_on: takenOn })
      .select()
      .single();
    if (error) throw new ApiError(400, "insert_failed", error.message);
    added.push(row);
  }
  await logActivity(supabase, profile.id, "property", id, "photos_added", { n: added.length });
  refreshListings();
  return json({ data: added }, 201);
});
