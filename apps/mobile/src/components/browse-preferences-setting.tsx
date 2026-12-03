import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  HIDDEN_MEDIA_OPTIONS,
  type BrowsePreferences,
  START_PAGE_OPTIONS,
} from "@moviewatchlist/shared";

import { useBrowsePreferences } from "@/lib/browse-preferences";

/**
 * Show (hide Movies or TV) and Start page, on the Membership tab. Shared with
 * the web Membership page through the profile row. Plain copy: the brand
 * guide keeps settings text joke-free.
 */
function BrowsePreferencesSetting() {
  const { preferences, update } = useBrowsePreferences();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(changes: Partial<BrowsePreferences>) {
    setSaving(true);
    setError(null);
    try {
      await update(changes);
    } catch {
      setError("Could not save your preference. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View>
      <Text className="mt-8 text-xs uppercase tracking-wide text-muted">
        Show
      </Text>
      <Options
        disabled={saving}
        onSelect={(value) => save({ hidden_media: value })}
        options={HIDDEN_MEDIA_OPTIONS}
        selected={preferences.hidden_media}
      />
      <Text className="mt-2 text-xs text-muted">
        Hides the other kind from Browse, Search, My Shelf and cast pages.
        Titles already on your shelf stay there.
      </Text>

      <Text className="mt-8 text-xs uppercase tracking-wide text-muted">
        Start page
      </Text>
      <Options
        disabled={saving}
        onSelect={(value) => save({ start_page: value })}
        options={START_PAGE_OPTIONS.filter(
          ({ value }) => value !== preferences.hidden_media,
        )}
        selected={preferences.start_page}
      />
      <Text className="mt-2 text-xs text-muted">
        Where the app opens when you&apos;re signed in.
      </Text>

      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="mt-3 text-sm text-primary"
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
BrowsePreferencesSetting.displayName = "BrowsePreferencesSetting";

/** A radio list in the style of the Region and Theme settings. */
function Options<T>({
  disabled,
  onSelect,
  options,
  selected,
}: {
  disabled: boolean;
  onSelect: (value: T) => void;
  options: { label: string; value: T }[];
  selected: T;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      className="mt-3 overflow-hidden rounded-md border border-line"
    >
      {options.map((option, index) => {
        const isSelected = option.value === selected;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ disabled, selected: isSelected }}
            className={`flex-row items-center gap-3 px-4 py-3 ${
              index > 0 ? "border-t border-line" : ""
            } ${isSelected ? "bg-line" : ""}`}
            disabled={disabled}
            key={option.label}
            onPress={() => {
              if (!isSelected) onSelect(option.value);
            }}
          >
            <Text className="flex-1 text-base text-fg">{option.label}</Text>
            {isSelected ? (
              <Text className="text-sm font-semibold text-fg">✓</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
Options.displayName = "Options";

export { BrowsePreferencesSetting };
