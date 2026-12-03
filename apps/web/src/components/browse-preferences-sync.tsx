"use client";

import { useEffect } from "react";

import {
  HIDDEN_MEDIA_COOKIE,
  PREFERENCE_COOKIE_MAX_AGE,
  SHOW_SPECIALS_COOKIE,
  START_PAGE_COOKIE,
} from "@/lib/browse-preferences-cookies";
import { createClient } from "@/lib/supabase/client";
import { BROWSE_PREFERENCES_EVENT } from "@/lib/use-hidden-media";
import { type BrowsePreferences, browsePreferencesFrom } from "@/types";

function setCookie(name: string, value: string | null) {
  document.cookie =
    value === null
      ? `${name}=; Path=/; Max-Age=0; SameSite=Lax`
      : `${name}=${value}; Path=/; Max-Age=${PREFERENCE_COOKIE_MAX_AGE}; SameSite=Lax`;
}

function writeCookies(preferences: BrowsePreferences | null) {
  const before = document.cookie;
  setCookie(START_PAGE_COOKIE, preferences?.start_page ?? null);
  setCookie(HIDDEN_MEDIA_COOKIE, preferences?.hidden_media ?? null);
  setCookie(SHOW_SPECIALS_COOKIE, preferences?.show_specials ? "1" : null);
  if (document.cookie !== before) {
    window.dispatchEvent(new Event(BROWSE_PREFERENCES_EVENT));
  }
}

/**
 * Keeps the browse-preference cookies (lib/browse-preferences-cookies.ts) in
 * step with the profile: refreshed on each page load while signed in, so a
 * change made in the mobile app arrives here, and cleared on sign-out, so the
 * next person on this browser sees everything. Lives in the root layout and
 * renders nothing. Reads go from the browser straight to Supabase, costing
 * the Worker nothing.
 */
function BrowsePreferencesSync() {
  useEffect(() => {
    const supabase = createClient();
    let latest = 0;

    async function sync(userId: string | null) {
      const run = ++latest;
      if (!userId) {
        writeCookies(null);
        return;
      }
      const { data, error } = await supabase
        .from("profiles")
        .select("hidden_media, show_specials, start_page")
        .eq("id", userId)
        .maybeSingle();
      // Keep what we have if the read fails or a newer sync has started.
      if (error || run !== latest) return;
      writeCookies(browsePreferencesFrom(data));
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN") {
        // Deferred: awaiting a Supabase call inside this callback deadlocks
        // the auth client.
        setTimeout(() => sync(session?.user.id ?? null), 0);
      } else if (event === "SIGNED_OUT") {
        sync(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return null;
}

BrowsePreferencesSync.displayName = "BrowsePreferencesSync";

export { BrowsePreferencesSync };
