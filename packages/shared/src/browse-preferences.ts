import type { MediaType } from "./types";

/**
 * Browse preferences on `profiles` (migration 006), shared by both apps. The
 * values are duplicated in that migration's CHECK constraints: change them
 * together.
 */

/** Where a member lands after signing in. */
export type StartPage = MediaType | "shelf";

export const DEFAULT_START_PAGE: StartPage = "movie";

/** In picker order. Labels use the brand vocabulary. */
export const START_PAGE_OPTIONS: { label: string; value: StartPage }[] = [
  { label: "Movies", value: "movie" },
  { label: "TV Shows", value: "tv" },
  { label: "My Shelf", value: "shelf" },
];

/** Options for hiding one kind of title; null shows both. */
export const HIDDEN_MEDIA_OPTIONS: {
  label: string;
  value: MediaType | null;
}[] = [
  { label: "Show movies and TV", value: null },
  { label: "Movies only", value: "tv" },
  { label: "TV only", value: "movie" },
];

export interface BrowsePreferences {
  hidden_media: MediaType | null;
  show_specials: boolean;
  start_page: StartPage;
}

export const DEFAULT_BROWSE_PREFERENCES: BrowsePreferences = {
  hidden_media: null,
  show_specials: false,
  start_page: DEFAULT_START_PAGE,
};

export function isStartPage(value: unknown): value is StartPage {
  return value === "movie" || value === "tv" || value === "shelf";
}

export function isMediaType(value: unknown): value is MediaType {
  return value === "movie" || value === "tv";
}

/**
 * The start page to use with a kind hidden: one pointing at the hidden kind
 * (which the database refuses to store) falls back to the other kind.
 */
export function effectiveStartPage(
  startPage: StartPage,
  hidden: MediaType | null,
): StartPage {
  if (hidden && startPage === hidden)
    return hidden === "movie" ? "tv" : "movie";
  return startPage;
}

/** Reads the preference columns off a profile row, tolerating bad values. */
export function browsePreferencesFrom(
  row: Partial<Record<keyof BrowsePreferences, unknown>> | null | undefined,
): BrowsePreferences {
  if (!row) return DEFAULT_BROWSE_PREFERENCES;
  const hidden_media = isMediaType(row.hidden_media) ? row.hidden_media : null;
  return {
    hidden_media,
    show_specials: row.show_specials === true,
    start_page: effectiveStartPage(
      isStartPage(row.start_page) ? row.start_page : DEFAULT_START_PAGE,
      hidden_media,
    ),
  };
}

/**
 * A show's seasons for listing: Specials (season 0) only when the member has
 * chosen to see them, and then after the numbered seasons, where TMDB puts
 * them first.
 */
export function listedSeasons<T extends { season_number: number }>(
  seasons: T[],
  showSpecials: boolean,
): T[] {
  const numbered = seasons.filter((season) => season.season_number > 0);
  if (!showSpecials) return numbered;
  return [
    ...numbered,
    ...seasons.filter((season) => season.season_number === 0),
  ];
}
