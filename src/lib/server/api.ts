import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { isViewOnlyEmail } from "./demo";
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { createHash } from "node:crypto";
import { isServiceRoleConfigured, isSupabaseConfigured } from "./env";
import { supabaseAdmin } from "./supabase";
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

export const json = (data: unknown, status = 200, headers?: Record<string, string>) => NextResponse.json(data, { status, headers });

/** Wraps a route handler: maps ApiError to JSON and hides unexpected errors. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>, { needsSupabase = true } = {}) {
  return async (...args: A) => {
    try {
      if (needsSupabase && !isSupabaseConfigured()) throw new ApiError(503, "not_configured", "Supabase keys are missing");
      const method = args[0] instanceof Request ? args[0].method : "GET";
      return await requestMethod.run(method, () => fn(...args));
    } catch (err) {
      unstable_rethrow(err); // let Next's own signals (prerender bail-outs, redirects) through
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
/** HTTP method of the current API request (set by handle); unknown means "treat as a write". */
const requestMethod = new AsyncLocalStorage<string>();

export async function requireUser(...roles: Role[]) {
  const supabase = await supabaseForUser();
  const {
    data: { user },
  } = await supabase.auth.getUser(); // verifies the JWT with Supabase, unlike getSession()
  if (!user) throw new ApiError(401, "unauthorized");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile) throw new ApiError(403, "no_profile");
  // The view-only demo admin can read everything and change nothing, whatever route it calls
  const method = requestMethod.getStore();
  if (isViewOnlyEmail(user.email) && method !== "GET" && method !== "HEAD") throw new ApiError(403, "demo_viewonly", "View-only demo account");
  if (roles.length && !roles.includes(profile.role as Role)) throw new ApiError(403, "forbidden");

  return {
    supabase,
    user,
    profile: {
      id: profile.id as string,
      role: profile.role as Role,
      full_name: (profile.full_name ?? null) as string | null,
      preferred_lang: profile.preferred_lang as string,
      city_id: (profile.city_id ?? null) as string | null,
      /** Demo accounts can look around and act, but never delete, change the team, or send real emails. */
      is_demo: Boolean(profile.is_demo),
    },
  };
}

/**
 * Rate limit per key (usually route + IP). Two layers:
 * 1. in-memory sliding window (instant, per server instance);
 * 2. shared fixed window in Postgres (hit_rate_limit), so the limit holds across every
 *    serverless instance. Keys are hashed: no raw IPs are stored. If the database is
 *    unreachable the in-memory layer still applies (fail open, never blocks real users).
 */
const hits = new Map<string, number[]>();
export async function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new ApiError(429, "rate_limited");
  recent.push(now);
  hits.set(key, recent);

  if (!isServiceRoleConfigured()) return;
  const hashed = createHash("sha256").update(key).digest("base64url").slice(0, 32);
  const { data, error } = await supabaseAdmin().rpc("hit_rate_limit", {
    p_key: `${key.split(":")[0]}:${hashed}`,
    p_window_seconds: Math.max(1, Math.round(windowMs / 1000)),
    p_max: max,
  });
  if (!error && data === false) throw new ApiError(429, "rate_limited");
}

/** Demo accounts can't do destructive or team-changing actions. */
export function forbidDemo(profile: { is_demo: boolean }) {
  if (profile.is_demo) throw new ApiError(403, "demo_readonly", "Not available in the demo account");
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
