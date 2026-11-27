import { after } from "next/server";
import { assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { visitCreateSchema } from "@/lib/server/schemas";
import { bookVisit } from "@/lib/server/visits";

/**
 * POST /api/visits — staff book a video visit. The request (if any) moves to "visit booked",
 * and both the person (in their time zone) and the agent get the details and a calendar invite.
 * Clashes with another visit of the same agent → 409 slot_taken.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, visitCreateSchema);
  const visit = await bookVisit(
    supabase,
    { ...b, agentId: profile.id, bookedBy: "agent", actorId: profile.id, simulateEmails: profile.is_demo },
    after,
  );
  return json({ data: visit }, 201);
});
