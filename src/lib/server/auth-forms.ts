import "server-only";
import { NextResponse } from "next/server";
import { ApiError, json } from "./api";

/**
 * Auth routes answer two kinds of callers:
 * - fetch() from the enhanced forms → JSON
 * - plain HTML form posts (no JavaScript) → 303 redirect to a page that shows the result
 */
export const wantsJson = (req: Request) => (req.headers.get("accept") ?? "").includes("application/json");

export async function formLang(req: Request) {
  const fromForm = (await req.clone().formData().catch(() => null))?.get("lang");
  const fromJson = fromForm ? null : ((await req.clone().json().catch(() => null)) as { lang?: string } | null)?.lang;
  const lang = fromForm ?? fromJson;
  return lang === "pt" || lang === "es" ? lang : "en";
}

/** Only same-site relative paths, never //host or absolute URLs (open redirect). */
export function safePath(path: unknown, fallback: string) {
  return typeof path === "string" && path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path : fallback;
}

export function fail(req: Request, err: unknown, page: string) {
  const code = err instanceof ApiError ? err.code : "internal_error";
  const status = err instanceof ApiError ? err.status : 500;
  if (!(err instanceof ApiError)) console.error("[auth]", err);
  if (wantsJson(req)) return json({ error: code }, status);
  const url = new URL(page, req.url);
  url.searchParams.set("error", code);
  return NextResponse.redirect(url, 303);
}

export const done = (req: Request, data: unknown, page: string, status = 200) =>
  wantsJson(req) ? json(data, status) : NextResponse.redirect(new URL(page, req.url), 303);
