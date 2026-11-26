import { handle, json, requireUser } from "@/lib/server/api";

/** GET /api/me — the signed-in user's profile (401 if signed out). */
export const GET = handle(async () => {
  const { user, profile } = await requireUser();
  return json({ user: { id: user.id, email: user.email }, profile });
});
