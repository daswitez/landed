import { after } from "next/server";
import { logActivity } from "@/lib/server/activity";
import { sendEmail, staffContacts } from "@/lib/server/email";
import { propertyReviewed } from "@/lib/server/email-templates";
import { notifySearchAlerts } from "@/lib/server/alerts";
import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { refreshListings } from "@/lib/server/listings-cache";
import { reviewSchema } from "@/lib/server/schemas";

/**
 * POST /api/properties/:id/review — admin approves (publishes) or sends back to the agent.
 * Only properties waiting for review can be reviewed.
 */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/properties/[id]/review">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("admin");
  const { decision } = await parseBody(req, reviewSchema);

  const { data, error } = await supabase
    .from("properties")
    .update({ status: decision === "approve" ? "published" : "draft" })
    .eq("id", id)
    .eq("status", "pending_review")
    .select("id, slug, status, approved_at, agent_id, title")
    .maybeSingle();
  if (error) throw new ApiError(400, "review_failed", error.message);
  if (!data) throw new ApiError(409, "not_pending", "The property is not waiting for review");
  await logActivity(supabase, profile.id, "property", id, decision === "approve" ? "approved" : "rejected");
  after(async () => {
    if (decision === "approve") await notifySearchAlerts(data.slug);
    const [agent] = await staffContacts([data.agent_id]);
    if (!agent) return;
    const title = (data.title as Record<string, string>)[agent.lang] ?? (data.title as Record<string, string>).en;
    const m = propertyReviewed({ lang: agent.lang, homeTitle: title, approved: decision === "approve", id: data.id });
    await sendEmail({ to: agent.email, ...m, template: "property_reviewed", relatedId: data.id, simulate: profile.is_demo });
  });
  refreshListings();
  return json({ data });
});
