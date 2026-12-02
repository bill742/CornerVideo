"use server";

import { revalidatePath } from "next/cache";

import { getTVShow } from "@/data/tv-loaders";
import { addToWatchlist, updateWatchStatus } from "@/lib/actions/watchlist";
import { createClient } from "@/lib/supabase/server";
import type { WatchStatus } from "@/types";

async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Not authenticated");
  return { supabase, user };
}

type AuthenticatedUser = Awaited<ReturnType<typeof getAuthenticatedUser>>;

/**
 * Reconcile a show's shelf status with episode progress, as mobile's
 * syncShowWatchStatus does (apps/mobile/src/lib/episodes.ts): any watched
 * episode makes it "watching", every episode makes it "watched", and a show
 * that isn't on the shelf is added at that status. Specials (season 0) don't
 * count, to match TMDB's episode total. It never downgrades to
 * "want_to_watch", and never adds a show with no watched episodes.
 *
 * Best-effort, like mobile: a failure here (a full free shelf included) is
 * logged and must not undo the episode mark.
 */
async function syncShowWatchStatus(
  { supabase, user }: AuthenticatedUser,
  showTmdbId: number
) {
  try {
    const { count, error } = await supabase
      .from("episode_watches")
      .select("episode_number", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("show_tmdb_id", showTmdbId)
      .gt("season_number", 0);
    if (error) throw new Error(error.message);
    const watchedCount = count ?? 0;
    if (watchedCount === 0) return;

    const { data: item, error: itemError } = await supabase
      .from("watchlist_items")
      .select("status")
      .eq("user_id", user.id)
      .eq("tmdb_id", showTmdbId)
      .eq("media_type", "tv")
      .maybeSingle();
    if (itemError) throw new Error(itemError.message);
    const current = (item?.status ?? null) as WatchStatus | null;

    const show = await getTVShow(String(showTmdbId));
    const totalEpisodes = show?.number_of_episodes ?? 0;
    const next: WatchStatus =
      totalEpisodes > 0 && watchedCount >= totalEpisodes
        ? "watched"
        : "watching";

    if (current === null) {
      const { error: addError } = await addToWatchlist(showTmdbId, "tv", next);
      if (addError) throw new Error(addError);
    } else if (next !== current) {
      await updateWatchStatus(showTmdbId, "tv", next);
    }
  } catch (error) {
    console.warn("Could not sync show watch status", error);
  }
}

export async function markEpisodeWatched(
  showTmdbId: number,
  seasonNumber: number,
  episodeNumber: number
) {
  const auth = await getAuthenticatedUser();
  const { supabase, user } = auth;

  const { error } = await supabase.from("episode_watches").upsert(
    {
      episode_number: episodeNumber,
      season_number: seasonNumber,
      show_tmdb_id: showTmdbId,
      user_id: user.id,
    },
    { onConflict: "user_id,show_tmdb_id,season_number,episode_number" }
  );

  if (error) throw new Error(error.message);
  await syncShowWatchStatus(auth, showTmdbId);
  revalidatePath(`/tv/${showTmdbId}/season/${seasonNumber}`);
}

/**
 * Mark every supplied episode of a season watched in one upsert. Matches
 * mobile's markSeasonWatched (apps/mobile/src/lib/episodes.ts).
 */
export async function markSeasonWatched(
  showTmdbId: number,
  seasonNumber: number,
  episodeNumbers: number[]
) {
  if (episodeNumbers.length === 0) return;
  const auth = await getAuthenticatedUser();
  const { supabase, user } = auth;

  const rows = episodeNumbers.map((episodeNumber) => ({
    episode_number: episodeNumber,
    season_number: seasonNumber,
    show_tmdb_id: showTmdbId,
    user_id: user.id,
  }));
  const { error } = await supabase.from("episode_watches").upsert(rows, {
    onConflict: "user_id,show_tmdb_id,season_number,episode_number",
  });

  if (error) throw new Error(error.message);
  await syncShowWatchStatus(auth, showTmdbId);
  revalidatePath(`/tv/${showTmdbId}/season/${seasonNumber}`);
}

export async function unmarkEpisodeWatched(
  showTmdbId: number,
  seasonNumber: number,
  episodeNumber: number
) {
  const auth = await getAuthenticatedUser();
  const { supabase, user } = auth;

  const { error } = await supabase
    .from("episode_watches")
    .delete()
    .eq("user_id", user.id)
    .eq("show_tmdb_id", showTmdbId)
    .eq("season_number", seasonNumber)
    .eq("episode_number", episodeNumber);

  if (error) throw new Error(error.message);
  await syncShowWatchStatus(auth, showTmdbId);
  revalidatePath(`/tv/${showTmdbId}/season/${seasonNumber}`);
}

export async function getWatchedEpisodesForSeason(
  showTmdbId: number,
  seasonNumber: number
): Promise<number[]> {
  const auth = await getAuthenticatedUser();
  const { supabase, user } = auth;

  const { data } = await supabase
    .from("episode_watches")
    .select("episode_number")
    .eq("user_id", user.id)
    .eq("show_tmdb_id", showTmdbId)
    .eq("season_number", seasonNumber);

  return (data ?? []).map((r) => r.episode_number);
}
