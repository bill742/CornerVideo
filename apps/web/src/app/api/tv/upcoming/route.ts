import { getUpcomingTV } from "@/data/tv-loaders";
import { jsonResponse } from "@/lib/api";

/** Not region-specific: TMDB's premiere dates for TV are worldwide. */
export async function GET() {
  const shows = await getUpcomingTV();

  return jsonResponse(shows, "Failed to fetch upcoming TV shows");
}
