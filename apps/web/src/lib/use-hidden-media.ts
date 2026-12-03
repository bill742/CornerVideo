"use client";

import { useSyncExternalStore } from "react";

import {
  HIDDEN_MEDIA_COOKIE,
  SHOW_SPECIALS_COOKIE,
} from "@/lib/browse-preferences-cookies";
import { type MediaType, isMediaType } from "@/types";

/** Fired after the preference cookies change in this tab. */
export const BROWSE_PREFERENCES_EVENT = "cv:browse-preferences";

function subscribe(onChange: () => void) {
  window.addEventListener(BROWSE_PREFERENCES_EVENT, onChange);
  return () => window.removeEventListener(BROWSE_PREFERENCES_EVENT, onChange);
}

function readCookie(name: string): string | undefined {
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

function readHiddenMedia(): MediaType | null {
  const value = readCookie(HIDDEN_MEDIA_COOKIE);
  return isMediaType(value) ? value : null;
}

function readShowSpecials(): boolean {
  return readCookie(SHOW_SPECIALS_COOKIE) === "1";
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

/**
 * Whether the member lists Specials (season 0; Membership → Preferences).
 * False during server rendering and hydration, like useHiddenMedia.
 */
function useShowSpecials(): boolean {
  return useSyncExternalStore(subscribe, readShowSpecials, () => false);
}

export { useHiddenMedia, useShowSpecials };
