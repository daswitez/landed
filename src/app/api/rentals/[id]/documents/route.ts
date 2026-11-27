import { ApiError, assertSameOrigin, handle, json, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";

const BUCKET = "tenant-docs";
const MAX = 10 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const RENTAL_DOC_TYPES = ["lease", "passport", "contract", "payslips_3", "tax_return", "bank_statements_3", "enrolment", "guarantor", "other"];

/**
 * POST /api/rentals/:id/documents — staff attach a document to a rental (multipart: file, docType).
 * For tenants without an account (or papers that came by email). Private bucket, folder rentals/<id>/.
 * If the tenant has (or later creates) an account with that email, they see these in "Your account".
 */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/rentals/[id]/documents">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  const { data: rental } = await supabase.from("rentals").select("id").eq("id", id).maybeSingle();
  if (!rental) throw new ApiError(404, "not_found");

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const docType = String(form?.get("docType") ?? "");
  if (!(file instanceof File) || !file.size) throw new ApiError(400, "no_file");
  if (!RENTAL_DOC_TYPES.includes(docType)) throw new ApiError(400, "bad_doc_type");
  if (file.size > MAX) throw new ApiError(413, "file_too_large");
  if (file.type && !TYPES.includes(file.type)) throw new ApiError(415, "unsupported_type");

  const safe = file.name.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80) || "document";
  const path = `rentals/${id}/${crypto.randomUUID()}-${safe}`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream" });
  if (upErr) throw new ApiError(400, "upload_failed", upErr.message);

  const { data, error } = await supabase
    .from("rental_documents")
    .insert({ rental_id: id, doc_type: docType, storage_path: path, file_name: file.name.slice(0, 200), size_bytes: file.size, uploaded_by: profile.id })
    .select("id, doc_type, file_name, created_at")
    .single();
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw new ApiError(400, "insert_failed", error.message);
  }
  await logActivity(supabase, profile.id, "rental", id, "document_added", { type: docType });
  return json({ data }, 201);
});
