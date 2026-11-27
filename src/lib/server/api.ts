import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { isSupabaseConfigured } from "./env";
import { supabaseForUser } from "./supabase";

export type Role = "admin" | "agent" | "tenant" | "owner";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Wraps a route handler: maps ApiError to JSON and hides unexpected errors. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>, { needsSupabase = true } = {}) {
  return async (...args: A) => {
    try {
      if (needsSupabase && !isSupabaseConfigured()) throw new ApiError(503, "not_configured", "Supabase keys are missing");
      return await fn(...args);
    } catch (err) {
      if (err instanceof ApiError) return json({ error: err.code, message: err.message }, err.status);
      console.error("[api]", err);
      return json({ error: "internal_error" }, 500);
    }
  };
}

/** Parses JSON or form data with a zod schema; 400 with field errors on failure. */
export async function parseBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  const type = req.headers.get("content-type") ?? "";
  let raw: unknown;
  if (type.includes("application/json")) {
    raw = await req.json().catch(() => null);
  } else {
    const form = await req.formData().catch(() => null);
    raw = form ? Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) : null;
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(400, "invalid_input", JSON.stringify(parsed.error.flatten().fieldErrors));
  }
  return parsed.data;
}

/** Returns the signed-in user and their role, or throws 401/403. */
export async function requireUser(...roles: Role[]) {
  const supabase = await supabaseForUser();
  const {
    data: { user },
  } = await supabase.auth.getUser(); // verifies the JWT with Supabase, unlike getSession()
  if (!user) throw new ApiError(401, "unauthorized");

  const { data: profile } = await supabase.from("profiles").select("id, role, full_name, preferred_lang, city_id").eq("id", user.id).single();
  if (!profile) throw new ApiError(403, "no_profile");
  if (roles.length && !roles.includes(profile.role as Role)) throw new ApiError(403, "forbidden");

  return { supabase, user, profile: profile as { id: string; role: Role; full_name: string | null; preferred_lang: string; city_id: string | null } };
}

/**
 * Best-effort in-memory rate limit per key (e.g. IP). Good enough for a single server;
 * swap for a shared store (Upstash/Redis or a Supabase table) when deploying to many instances.
 */
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new ApiError(429, "rate_limited");
  recent.push(now);
  hits.set(key, recent);
}

export const clientIp = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";

/** Rejects cross-site POSTs from browsers (cookie-based auth needs CSRF protection). */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients and same-origin form posts in some browsers
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (new URL(origin).host !== host) throw new ApiError(403, "bad_origin");
}
