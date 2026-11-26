import { NextResponse } from "next/server";
import { ApiError, assertSameOrigin, clientIp, handle, json, parseBody, rateLimit, requireUser } from "@/lib/server/api";
import { isServiceRoleConfigured } from "@/lib/server/env";
import { ownerRequestSchema } from "@/lib/server/schemas";
import { supabaseAdmin } from "@/lib/server/supabase";

/**
 * POST /api/owner-requests — public form for owners who want to rent out their home.
 * Answers JSON to fetch() and redirects plain HTML form posts (works without JavaScript).
 */
export async function POST(req: Request) {
  const wantsJson = (req.headers.get("accept") ?? "").includes("application/json");
  const lang = (await req.clone().formData().catch(() => null))?.get("lang");
  const base = `/${lang === "pt" || lang === "es" ? lang : "en"}/owners`;

  try {
    assertSameOrigin(req);
    rateLimit(`owner-request:${clientIp(req)}`, 5, 10 * 60 * 1000);
    const body = await parseBody(req, ownerRequestSchema);

    // Honeypot filled: answer as if it worked, store nothing.
    if (!body.website) {
      if (!isServiceRoleConfigured()) throw new ApiError(503, "not_configured", "Supabase keys are missing");
      const { error } = await supabaseAdmin()
        .from("owner_requests")
        .insert({
          full_name: body.name,
          email: body.email,
          phone: body.phone,
          lang: body.lang,
          city_id: body.city,
          address: body.address,
          property_type: body.type,
          furnished: body.furnished,
          available_from: body.availableFrom,
          expected_rent: body.expectedRent,
          message: body.message,
          consent_at: new Date().toISOString(),
        });
      if (error) {
        console.error("[owner-requests] insert", error.message);
        throw new ApiError(500, "insert_failed");
      }
      // TODO: notify the agents of that city (email) once an email provider is chosen.
    }

    if (wantsJson) return json({ ok: true }, 201);
    return NextResponse.redirect(new URL(`${base}/sent`, req.url), 303);
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 500;
    const code = err instanceof ApiError ? err.code : "internal_error";
    if (!(err instanceof ApiError)) console.error("[owner-requests]", err);
    if (wantsJson) return json({ error: code }, status);
    return NextResponse.redirect(new URL(`${base}?error=${code}#owner-form`, req.url), 303);
  }
}

/** GET /api/owner-requests?status=new — agents and admins only. */
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser("agent", "admin");
  const status = new URL(req.url).searchParams.get("status");
  let query = supabase
    .from("owner_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw new ApiError(500, "query_failed", error.message);
  return json({ data });
});
