import { ApiError, handle, json } from "@/lib/server/api";
import { assertCron } from "@/lib/server/cron";
import { seedDemo } from "@/lib/server/demo-seed";
import { env } from "@/lib/server/env";
import { refreshListings } from "@/lib/server/listings-cache";
import { supabaseAdmin } from "@/lib/server/supabase";

export const maxDuration = 60;

/**
 * GET /api/cron/reset-demo — every night, put the public demo back to its starting state:
 * demo accounts, requests, visits, rentals, documents, and the demo homes (from their snapshot).
 * Real people's data is never touched.
 */
export const GET = handle(async (req: Request) => {
  assertCron(req);
  if (!env.demoPassword) throw new ApiError(503, "demo_unavailable", "DEMO_PASSWORD is not set");
  const log: string[] = [];
  await seedDemo(supabaseAdmin(), env.demoPassword, (s) => log.push(s));
  refreshListings();
  return json({ ok: true, log });
});
