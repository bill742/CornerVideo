import type { MediaType, StartPage } from "@/types";

/**
 * The browse preferences that pages need before (or without) a Supabase round
 * trip, copied from `profiles` into cookies:
 *
 * - START_PAGE_COOKIE lets the "/" middleware send a member to their start
 *   page without calling Supabase (it only checks for a session cookie, to
 *   keep Workers CPU down).
 * - HIDDEN_MEDIA_COOKIE lets the static browse, search and cast pages hide a
 *   kind of title in the browser as soon as they hydrate.
 * - SHOW_SPECIALS_COOKIE ("1" when on) lets the cached show pages list
 *   Specials (season 0) for members who want them.
 *
 * Not HttpOnly: client components read them. Neither is sensitive, and the
 * profile row stays the source of truth. Written on sign-in, on saving
 * preferences and by BrowsePreferencesSync; cleared on sign-out.
 */
export const START_PAGE_COOKIE = "cv_start";
export const HIDDEN_MEDIA_COOKIE = "cv_hide";
export const SHOW_SPECIALS_COOKIE = "cv_specials";

/** A year: the cookies are rewritten on every page load anyway. */
export const PREFERENCE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** The page a start-page preference points at. */
export function startPagePath(startPage: StartPage): string {
  if (startPage === "shelf") return "/my-shelf";
  return startPage === "tv" ? "/tv" : "/movies";
}

/** The browse aisle to show when the other kind is hidden. */
export function browsePath(hidden: MediaType | null): string {
  return hidden === "movie" ? "/tv" : "/movies";
}
