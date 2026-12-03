"use client";

import { useSyncExternalStore } from "react";

import { HIDDEN_MEDIA_COOKIE } from "@/lib/browse-preferences-cookies";
import { type MediaType, isMediaType } from "@/types";

/** Fired after the preference cookies change in this tab. */
export const BROWSE_PREFERENCES_EVENT = "cv:browse-preferences";

function subscribe(onChange: () => void) {
  window.addEventListener(BROWSE_PREFERENCES_EVENT, onChange);
  return () => window.removeEventListener(BROWSE_PREFERENCES_EVENT, onChange);
}

function readHiddenMedia(): MediaType | null {
  const match = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${HIDDEN_MEDIA_COOKIE}=`));
  const value = match?.slice(HIDDEN_MEDIA_COOKIE.length + 1);
  return isMediaType(value) ? value : null;
}

/**
 * The kind of title the member has hidden (Membership → Preferences), or
 * null. Read from the cookie copy, so static pages need no request for it.
 * Null during server rendering and hydration, so the page renders both kinds
 * first and drops the hidden one right after.
 */
function useHiddenMedia(): MediaType | null {
  return useSyncExternalStore(subscribe, readHiddenMedia, () => null);
}

export { useHiddenMedia };
