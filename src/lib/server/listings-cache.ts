import "server-only";
import { revalidateTag } from "next/cache";

/**
 * The public pages cache listings for a few minutes (tag "listings").
 * After staff change a home, expire it right away so the next visitor sees the change.
 */
export const refreshListings = () => revalidateTag("listings", { expire: 0 });
