import type { Metadata } from "next";
import Link from "next/link";

import { BookMarked } from "lucide-react";

import {
  type WatchlistEntry,
  WatchlistView,
} from "@/components/watchlist/watchlist-view";

import { getMovie } from "@/data/loaders";
import { getTVShow } from "@/data/tv-loaders";
import { getWatchlistItems } from "@/lib/actions/watchlist";
import { requireUser } from "@/lib/auth";
import { readBrowsePreferences } from "@/lib/browse-preferences";
import { browsePath } from "@/lib/browse-preferences-cookies";
import { createClient } from "@/lib/supabase/server";
import type { WatchlistItem } from "@/types";

export const metadata: Metadata = {
  title: "My Shelf",
};

/**
 * Resolves each saved id against TMDB, normalizing movies and shows into one
 * shape. Entries whose lookup fails are dropped, so the rendered list and the
 * count above it always agree.
 *
 * The lookups go through Next's data cache, shared with the detail pages, so
 * a title anyone has opened lately costs no TMDB call. On Cloudflare each
 * cached lookup is about three subrequests (cache match, fetch, cache put).
 * The Workers free plan's 50 per request dropped titles past ~25, which is why
 * these were once uncached; Workers Paid allows thousands.
 */
async function resolveEntries(
  items: WatchlistItem[]
): Promise<WatchlistEntry[]> {
  const resolved = await Promise.all(
    items.map(async (item): Promise<WatchlistEntry | null> => {
      const id = String(item.tmdb_id);
      const shared = {
        id: item.id,
        mediaType: item.media_type,
        status: item.status,
        tmdbId: item.tmdb_id,
      };

      if (item.media_type === "tv") {
        const show = await getTVShow(id);

        return show
          ? {
              ...shared,
              date: show.first_air_date ?? null,
              href: `/tv/${show.id}`,
              posterPath: show.poster_path,
              title: show.name,
            }
          : null;
      }

      const movie = await getMovie(id);

      return movie
        ? {
            ...shared,
            date: movie.release_date ?? null,
            href: `/movies/${movie.id}`,
            posterPath: movie.poster_path,
            title: movie.title,
          }
        : null;
    })
  );

  return resolved.filter((entry): entry is WatchlistEntry => entry !== null);
}

export default async function WatchlistPage() {
  const user = await requireUser("/my-shelf");

  const [allItems, { hidden_media: hidden }] = await Promise.all([
    getWatchlistItems(),
    createClient().then((supabase) => readBrowsePreferences(supabase, user.id)),
  ]);
  // A hidden kind (Membership → Preferences) isn't shown, so it isn't looked
  // up on TMDB either. The rows stay on the shelf.
  const items = hidden
    ? allItems.filter((item) => item.media_type !== hidden)
    : allItems;

  if (items.length === 0) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
        <BookMarked className="text-muted-foreground h-12 w-12" />
        <h1 className="font-display text-3xl font-semibold tracking-wide">
          Your shelf is empty
        </h1>
        <p className="text-muted-foreground max-w-sm">
          Add movies and shows from any title page, and they&apos;ll wait here
          with their premiere dates.
        </p>
        <Link
          className="text-primary font-semibold underline underline-offset-4"
          href={browsePath(hidden)}
        >
          Browse the aisles
        </Link>
      </div>
    );
  }

  const entries = await resolveEntries(items);

  return (
    <div className="py-8">
      <h1 className="font-display mb-6 text-4xl font-semibold tracking-wide">
        My Shelf
      </h1>
      <WatchlistView entries={entries} hidden={hidden} />
    </div>
  );
}
