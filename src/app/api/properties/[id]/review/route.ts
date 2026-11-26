import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { reviewSchema } from "@/lib/server/schemas";

/**
 * POST /api/properties/:id/review — admin approves (publishes) or sends back to the agent.
 * Only properties waiting for review can be reviewed.
 */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/properties/[id]/review">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase } = await requireUser("admin");
  const { decision } = await parseBody(req, reviewSchema);

  const { data, error } = await supabase
    .from("properties")
    .update({ status: decision === "approve" ? "published" : "draft" })
    .eq("id", id)
    .eq("status", "pending_review")
    .select("id, status, approved_at")
    .maybeSingle();
  if (error) throw new ApiError(400, "review_failed", error.message);
  if (!data) throw new ApiError(409, "not_pending", "The property is not waiting for review");
  // TODO: store the review note and notify the agent once notifications exist.
  return json({ data });
});
