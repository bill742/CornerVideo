import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import type { MediaType, WatchStatus } from "@moviewatchlist/shared";
import {
  ADD_TO_SHELF_STATUSES,
  WATCH_STATUS_LABELS,
  WATCH_STATUS_OPTIONS,
} from "@moviewatchlist/shared";

import { useAuth } from "@/lib/auth-context";
import {
  answerAlertsOffer,
  shouldOfferAlerts,
  syncReminders,
} from "@/lib/reminders";
import { useSignInPrompt } from "@/lib/sign-in-prompt";
import {
  addToWatchlist,
  getWatchlistStatus,
  removeFromWatchlist,
  updateWatchStatus,
} from "@/lib/watchlist";
import { useBrand } from "@/lib/theme";

interface WatchlistButtonProps {
  tmdbId: number;
  mediaType: MediaType;
}

/**
 * After the first add of a title with a release still to come, offer New
 * release alerts to a Premium member who hasn't chosen yet. This is where the
 * notification permission is first asked for (besides the Membership switch),
 * so the system prompt follows a reason the member can see.
 */
async function offerAlerts(tmdbId: number, mediaType: MediaType) {
  const offer = await shouldOfferAlerts(tmdbId, mediaType);
  if (!offer) return;
  Alert.alert(
    "Turn on New release alerts?",
    `Get a notification at 9am on the day ${offer.title} comes out.`,
    [
      {
        onPress: () => answerAlertsOffer(false),
        style: "cancel",
        text: "Not now",
      },
      { onPress: () => answerAlertsOffer(true), text: "Turn on" },
    ],
  );
}

interface StatusSheetProps {
  /** The title's status, ticked in the list; null when adding. */
  current: WatchStatus | null;
  heading?: string;
  onClose: () => void;
  /** iOS only: runs once the sheet has finished sliding away. */
  onDismiss?: () => void;
  onRemove?: () => void;
  onSelect: (status: WatchStatus) => void;
  options: WatchStatus[];
  visible: boolean;
}

/** The bottom sheet of statuses, for adding a title or changing its status. */
function StatusSheet({
  current,
  heading,
  onClose,
  onDismiss,
  onRemove,
  onSelect,
  options,
  visible,
}: StatusSheetProps) {
  return (
    <Modal
      animationType="slide"
      onDismiss={onDismiss}
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <Pressable className="flex-1 justify-end bg-black/60" onPress={onClose}>
        <View className="rounded-t-3xl bg-surface px-4 pb-10 pt-3">
          <View className="mb-3 self-center h-1 w-10 rounded-full bg-line" />
          {heading ? (
            <Text className="px-4 pb-2 text-sm text-muted">{heading}</Text>
          ) : null}
          {options.map((option) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: current === option }}
              className="flex-row items-center justify-between rounded-md px-4 py-4 active:bg-line"
              key={option}
              onPress={() => onSelect(option)}
            >
              <Text className="text-base text-fg">
                {WATCH_STATUS_LABELS[option]}
              </Text>
              {current === option ? (
                <Text className="text-base text-fg">✓</Text>
              ) : null}
            </Pressable>
          ))}
          {onRemove ? (
            <Pressable
              accessibilityRole="button"
              className="mt-1 rounded-md px-4 py-4 active:bg-line"
              onPress={onRemove}
            >
              <Text className="text-base text-primary">Remove from shelf</Text>
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    </Modal>
  );
}
StatusSheet.displayName = "StatusSheet";

function WatchlistButton({ mediaType, tmdbId }: WatchlistButtonProps) {
  const { colors } = useBrand();
  const { session } = useAuth();
  const { runWithAccount } = useSignInPrompt();
  const userId = session?.user.id ?? null;
  // Bumped by every write, so a status read that started before one can't
  // overwrite its result (sign-in reloads the status while the add it
  // resumes is in flight).
  const writes = useRef(0);
  const [status, setStatus] = useState<WatchStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  // A guest's pick, held until the add sheet has gone: iOS can't present the
  // sign-in prompt while another modal is still on screen.
  const pendingAdd = useRef<WatchStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Re-read when the member changes: signing in may reveal the title is
  // already on their shelf, and signing out empties it.
  useEffect(() => {
    let active = true;
    const startedAt = writes.current;
    getWatchlistStatus(tmdbId, mediaType)
      .then((next) => active && writes.current === startedAt && setStatus(next))
      .catch(() => active && writes.current === startedAt && setStatus(null))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [mediaType, tmdbId, userId]);

  /**
   * Adds the title at the status picked. Also the action resumed after a guest
   * signs in from the prompt, when the account may already have it shelved:
   * keep that status rather than overwriting it.
   */
  async function add(next: WatchStatus) {
    writes.current += 1;
    setBusy(true);
    setError(null);
    try {
      const existing = await getWatchlistStatus(tmdbId, mediaType);
      if (existing) {
        setStatus(existing);
        return;
      }
      await addToWatchlist(tmdbId, mediaType, next);
      setStatus(next);
      syncReminders();
      // Alerts are for titles still to watch; a watched one gets none.
      if (next !== "watched") offerAlerts(tmdbId, mediaType);
    } catch (actionError) {
      // Say why (e.g. the free-tier limit) rather than failing silently.
      // Status only changes after a successful write, so it's still accurate.
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Could not update your shelf. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  function onPickAdd(next: WatchStatus) {
    setAddOpen(false);
    if (userId || Platform.OS !== "ios") {
      runWithAccount(() => add(next));
    } else {
      pendingAdd.current = next;
    }
  }

  function onAddSheetDismissed() {
    const next = pendingAdd.current;
    pendingAdd.current = null;
    if (next) runWithAccount(() => add(next));
  }

  async function onSelectStatus(next: WatchStatus) {
    writes.current += 1;
    setPickerOpen(false);
    setBusy(true);
    setError(null);
    try {
      await updateWatchStatus(tmdbId, mediaType, next);
      setStatus(next);
      syncReminders();
    } catch (actionError) {
      // Say why (e.g. the free-tier limit) rather than failing silently.
      // Status only changes after a successful write, so it's still accurate.
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Could not update your shelf. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function onRemove() {
    writes.current += 1;
    setPickerOpen(false);
    setBusy(true);
    setError(null);
    try {
      await removeFromWatchlist(tmdbId, mediaType);
      setStatus(null);
      syncReminders();
    } catch (actionError) {
      // Say why (e.g. the free-tier limit) rather than failing silently.
      // Status only changes after a successful write, so it's still accurate.
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Could not update your shelf. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <View className="h-12 items-center justify-center rounded-md bg-surface">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const errorText = error ? (
    <Text className="mt-2 text-sm text-primary">{error}</Text>
  ) : null;

  if (status === null) {
    return (
      <>
        <Pressable
          accessibilityRole="button"
          className="h-12 items-center justify-center rounded-md bg-primary active:opacity-80"
          disabled={busy}
          onPress={() => setAddOpen(true)}
        >
          {busy ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text className="text-base font-semibold text-on-primary">
              Add to shelf
            </Text>
          )}
        </Pressable>
        {errorText}

        <StatusSheet
          current={null}
          heading="Add as"
          onClose={() => setAddOpen(false)}
          onDismiss={onAddSheetDismissed}
          onSelect={onPickAdd}
          options={ADD_TO_SHELF_STATUSES}
          visible={addOpen}
        />
      </>
    );
  }

  return (
    <>
      <Pressable
        className="h-12 flex-row items-center justify-center gap-2 rounded-md border border-line bg-surface active:opacity-80"
        disabled={busy}
        onPress={() => setPickerOpen(true)}
      >
        {busy ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Text className="text-base font-semibold text-fg">
            {WATCH_STATUS_LABELS[status]}
          </Text>
        )}
      </Pressable>
      {errorText}

      <StatusSheet
        current={status}
        onClose={() => setPickerOpen(false)}
        onRemove={onRemove}
        onSelect={onSelectStatus}
        options={WATCH_STATUS_OPTIONS}
        visible={pickerOpen}
      />
    </>
  );
}
WatchlistButton.displayName = "WatchlistButton";

export { WatchlistButton };
