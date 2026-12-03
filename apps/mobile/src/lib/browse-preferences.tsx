import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  type BrowsePreferences,
  browsePreferencesFrom,
  DEFAULT_BROWSE_PREFERENCES,
  type MediaType,
} from "@moviewatchlist/shared";

import { useAuth } from "./auth-context";
import { requireUserId } from "./session";
import { supabase } from "./supabase";

/**
 * The device's copy of the browse preferences, so launch can open on the
 * member's start page before the profile has been read. The profile row is
 * the source of truth, shared with the web app's Membership page.
 */
const STORAGE_KEY = "browse:preferences";

interface BrowsePreferencesContextValue {
  preferences: BrowsePreferences;
  /**
   * Whether `preferences` are the member's own, from this device's copy or
   * the profile, rather than defaults standing in while they load.
   */
  known: boolean;
  /** Saves to the profile, then applies here. Throws if the save fails. */
  update: (changes: Partial<BrowsePreferences>) => Promise<void>;
}

const BrowsePreferencesContext =
  createContext<BrowsePreferencesContextValue | null>(null);

async function readStored(): Promise<BrowsePreferences | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (!raw) return null;
  try {
    return browsePreferencesFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

function store(preferences: BrowsePreferences) {
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)).catch(
    () => {},
  );
}

/**
 * Start page, hidden kind and Specials, for a signed-in member (Membership →
 * Preferences). A guest gets the defaults: everything shown, opening on
 * Browse → Movies. Re-read from the profile on sign-in and at launch, so a
 * change made on the web arrives here; cleared on sign-out.
 */
function BrowsePreferencesProvider({ children }: { children: ReactNode }) {
  const { initializing, session } = useAuth();
  const userId = session?.user.id ?? null;
  // The device's copy, read at launch; then the profile's, per member.
  const [stored, setStored] = useState<BrowsePreferences | null>(null);
  const [fromProfile, setFromProfile] = useState<{
    preferences: BrowsePreferences;
    userId: string;
  } | null>(null);

  const ownProfile = userId !== null && fromProfile?.userId === userId;
  const preferences = !userId
    ? DEFAULT_BROWSE_PREFERENCES
    : ownProfile
      ? fromProfile.preferences
      : (stored ?? DEFAULT_BROWSE_PREFERENCES);
  const known = userId !== null && (ownProfile || stored !== null);

  useEffect(() => {
    let active = true;
    readStored().then((saved) => {
      if (active) setStored(saved);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (initializing) return;
    let active = true;

    if (!userId) {
      // Signed out: the next account on this device starts from defaults.
      AsyncStorage.removeItem(STORAGE_KEY)
        .catch(() => {})
        .then(() => {
          if (active) setStored(null);
        });
      return () => {
        active = false;
      };
    }

    supabase
      .from("profiles")
      .select("hidden_media, show_specials, start_page")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        // Offline, the device keeps what it last had.
        if (!active || error || !data) return;
        const next = browsePreferencesFrom(data);
        setFromProfile({ preferences: next, userId });
        store(next);
      });
    return () => {
      active = false;
    };
  }, [initializing, userId]);

  const update = useCallback(
    async (changes: Partial<BrowsePreferences>) => {
      // Cleaned like a read: a start page on a hidden kind moves to the other
      // kind, which is what the database's CHECK requires.
      const next = browsePreferencesFrom({ ...preferences, ...changes });
      const id = await requireUserId();
      const { error } = await supabase
        .from("profiles")
        .update({
          hidden_media: next.hidden_media,
          start_page: next.start_page,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw new Error(error.message);
      setFromProfile({ preferences: next, userId: id });
      store(next);
    },
    [preferences],
  );

  const value = useMemo(
    () => ({ known, preferences, update }),
    [known, preferences, update],
  );

  return (
    <BrowsePreferencesContext.Provider value={value}>
      {children}
    </BrowsePreferencesContext.Provider>
  );
}
BrowsePreferencesProvider.displayName = "BrowsePreferencesProvider";

function useBrowsePreferences(): BrowsePreferencesContextValue {
  const context = useContext(BrowsePreferencesContext);
  if (!context) {
    throw new Error(
      "useBrowsePreferences must be used within a BrowsePreferencesProvider",
    );
  }
  return context;
}

/** The kind the member keeps when they've hidden one. */
function otherMedia(hidden: MediaType): MediaType {
  return hidden === "movie" ? "tv" : "movie";
}

export { BrowsePreferencesProvider, otherMedia, useBrowsePreferences };
