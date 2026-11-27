import { z } from "zod";
import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";

const alertSchema = z.object({
  lang: z.enum(["en", "pt", "es"]).default("en"),
  label: z.string().trim().min(1).max(200),
  filters: z.object({
    city: z.enum(["lisboa", "porto"]),
    max: z.number().int().positive().nullable().optional(),
    beds: z.array(z.number().int().min(0).max(3)).max(4).optional(),
    pets: z.boolean().optional(),
    hoods: z.array(z.string().max(60)).max(20).optional(),
    to: z.string().max(60).nullable().optional(),
    mins: z.number().int().min(5).max(120).nullable().optional(),
    pin: z.tuple([z.number(), z.number()]).nullable().optional(),
  }),
});

/** POST /api/alerts — "tell me when a home like this is published" (signed in). Max 10 per person. */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { supabase, user } = await requireUser();
  const b = await parseBody(req, alertSchema);
  const { count } = await supabase.from("saved_searches").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= 10) throw new ApiError(409, "too_many_alerts");
  const { data, error } = await supabase
    .from("saved_searches")
    .insert({ user_id: user.id, lang: b.lang, label: b.label, filters: b.filters })
    .select()
    .single();
  if (error) throw new ApiError(400, "insert_failed", error.message);
  return json({ data }, 201);
});
