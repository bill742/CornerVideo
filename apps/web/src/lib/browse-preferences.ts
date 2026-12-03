import { cookies } from "next/headers";

import type { SupabaseClient } from "@supabase/supabase-js";
import "server-only";

import {
  HIDDEN_MEDIA_COOKIE,
  PREFERENCE_COOKIE_MAX_AGE,
  SHOW_SPECIALS_COOKIE,
  START_PAGE_COOKIE,
} from "@/lib/browse-preferences-cookies";
import { type BrowsePreferences, browsePreferencesFrom } from "@/types";

/** The member's browse preferences, or the defaults if the read fails. */
export async function readBrowsePreferences(
  supabase: SupabaseClient,
  userId: string
): Promise<BrowsePreferences> {
  const { data } = await supabase
    .from("profiles")
    .select("hidden_media, show_specials, start_page")
    .eq("id", userId)
    .maybeSingle();
  return browsePreferencesFrom(data);
}

/**
 * Copies the preferences into the cookies described in
 * browse-preferences-cookies.ts. Only from a server action or route handler,
 * which can write cookies.
 */
export async function writePreferenceCookies(
  preferences: BrowsePreferences
): Promise<void> {
  const store = await cookies();
  const options = {
    maxAge: PREFERENCE_COOKIE_MAX_AGE,
    path: "/",
    sameSite: "lax" as const,
  };
  store.set(START_PAGE_COOKIE, preferences.start_page, options);
  if (preferences.hidden_media) {
    store.set(HIDDEN_MEDIA_COOKIE, preferences.hidden_media, options);
  } else {
    store.delete(HIDDEN_MEDIA_COOKIE);
  }
  if (preferences.show_specials) {
    store.set(SHOW_SPECIALS_COOKIE, "1", options);
  } else {
    store.delete(SHOW_SPECIALS_COOKIE);
  }
}

/** Reads the preferences and refreshes their cookies, for sign-in. */
export async function syncPreferenceCookies(
  supabase: SupabaseClient,
  userId: string
): Promise<BrowsePreferences> {
  const preferences = await readBrowsePreferences(supabase, userId);
  await writePreferenceCookies(preferences);
  return preferences;
}
