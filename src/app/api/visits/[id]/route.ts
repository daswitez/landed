import { after } from "next/server";
import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { visitUpdateSchema } from "@/lib/server/schemas";
import { sendEmail } from "@/lib/server/email";
import { visitCancelled } from "@/lib/server/email-templates";

/** PATCH /api/visits/:id — mark a visit as done, no-show or cancelled (the person is told), or add notes. */
export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/visits/[id]">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, visitUpdateSchema);
  const patch: Record<string, unknown> = {};
  if (b.status) patch.status = b.status;
  if (b.notes !== undefined) patch.notes = b.notes;
  if (!Object.keys(patch).length) throw new ApiError(400, "nothing_to_update");
  const { data, error } = await supabase.from("visits").update(patch).eq("id", id).select("*, properties(title)").single();
  if (error) throw new ApiError(400, "update_failed", error.message);
  if (b.status) {
    await logActivity(supabase, profile.id, "visit", id, b.status);
    if (data.lead_id) await logActivity(supabase, profile.id, "lead", data.lead_id, `visit_${b.status}`);
  }
  if (b.status === "cancelled") {
    after(async () => {
      const titles = (data.properties?.title ?? null) as Record<string, string> | null;
      const m = visitCancelled({ lang: data.lang, name: data.tenant_name.split(" ")[0], homeTitle: titles?.[data.lang] ?? titles?.en, startsAt: data.starts_at, tz: data.tenant_time_zone });
      await sendEmail({ to: data.tenant_email, ...m, template: "visit_cancelled", relatedId: id });
    });
  }
  return json({ data });
});
