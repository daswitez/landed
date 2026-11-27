import "server-only";
import { timingSafeEqual } from "node:crypto";
import { ApiError } from "./api";
import { env } from "./env";

/** Scheduled jobs only: "Authorization: Bearer <CRON_SECRET>" (what Vercel Cron sends). */
export function assertCron(req: Request) {
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${env.cronSecret}`);
  if (!env.cronSecret || got.length !== want.length || !timingSafeEqual(got, want)) throw new ApiError(401, "unauthorized");
}
