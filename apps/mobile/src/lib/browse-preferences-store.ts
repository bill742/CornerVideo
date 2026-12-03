import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  type BrowsePreferences,
  browsePreferencesFrom,
} from "@moviewatchlist/shared";

/**
 * The device's copy of the browse preferences, so launch can open on the
 * member's start page before the profile has been read, and New release
 * alerts can check Show Specials outside React. The profile row is the source
 * of truth, shared with the web app's Membership page; BrowsePreferencesProvider
 * keeps this copy in step with it.
 */
const STORAGE_KEY = "browse:preferences";

/** Null for a guest, or before the first read from the profile. */
export async function readStoredBrowsePreferences(): Promise<BrowsePreferences | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
  if (!raw) return null;
  try {
    return browsePreferencesFrom(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function storeBrowsePreferences(
  preferences: BrowsePreferences,
): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(preferences)).catch(
    () => {},
  );
}

/** On sign-out, so the next account on this device starts from defaults. */
export async function clearStoredBrowsePreferences(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
}
