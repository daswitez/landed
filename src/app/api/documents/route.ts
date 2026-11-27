import { ApiError, assertSameOrigin, handle, json, requireUser } from "@/lib/server/api";
import { isServiceRoleConfigured } from "@/lib/server/env";
import { supabaseAdmin } from "@/lib/server/supabase";

const BUCKET = "tenant-docs";
const MAX = 10 * 1024 * 1024;
const TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const DOC_TYPES = ["passport", "contract", "payslips_3", "tax_return", "bank_statements_3", "enrolment", "guarantor"];

/**
 * POST /api/documents — a signed-in person uploads one document (multipart: file, docType).
 * Stored in a PRIVATE bucket under their own folder (RLS: only they and staff can read it).
 * Their open requests get the document ticked for the agent automatically.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { supabase, user } = await requireUser();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const docType = String(form?.get("docType") ?? "");
  if (!(file instanceof File) || !file.size) throw new ApiError(400, "no_file");
  if (!DOC_TYPES.includes(docType)) throw new ApiError(400, "bad_doc_type");
  if (file.size > MAX) throw new ApiError(413, "file_too_large");
  if (file.type && !TYPES.includes(file.type)) throw new ApiError(415, "unsupported_type");

  const safe = file.name.normalize("NFD").replace(/[^\w.-]+/g, "_").slice(-80) || "document";
  const path = `${user.id}/${crypto.randomUUID()}-${safe}`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream" });
  if (upErr) throw new ApiError(400, "upload_failed", upErr.message);

  const { data, error } = await supabase
    .from("tenant_documents")
    .insert({ user_id: user.id, doc_type: docType, storage_path: path, file_name: file.name.slice(0, 200), size_bytes: file.size })
    .select()
    .single();
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw new ApiError(400, "insert_failed", error.message);
  }

  // Tick it on the person's requests so the agent sees it (server key; only this person's rows)
  if (isServiceRoleConfigured()) {
    const db = supabaseAdmin();
    const { data: leads } = await db
      .from("assistant_leads")
      .select("id, documents_received")
      .or(`user_id.eq.${user.id},email.eq."${(user.email ?? "").toLowerCase().replace(/"/g, "")}"`);
    for (const l of leads ?? []) {
      const docs = new Set<string>(l.documents_received ?? []);
      if (!docs.has(docType)) {
        docs.add(docType);
        await db.from("assistant_leads").update({ documents_received: [...docs] }).eq("id", l.id);
      }
    }
  }
  return json({ data }, 201);
});
