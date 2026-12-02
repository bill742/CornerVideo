"use client";

import { useEffect, useRef, useState, useTransition } from "react";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BookMarked, BookPlus, ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { addToWatchlist, removeFromWatchlist } from "@/lib/actions/watchlist";
import { SHELF_CHANGED_EVENT, savePendingAdd } from "@/lib/pending-add";
import { createClient } from "@/lib/supabase/client";
import {
  ADD_TO_SHELF_STATUSES,
  type MediaType,
  WATCH_STATUS_LABELS,
  type WatchStatus,
} from "@/types";

interface Props {
  mediaType: MediaType;
  tmdbId: number;
}

/**
 * Resolves its own auth and watchlist state in the browser.
 *
 * The detail pages used to pass `isLoggedIn`/`existingItem` down from a server
 * `auth.getUser()` call. That cookie read made every movie and TV page dynamic,
 * so a page whose content is identical for everyone still cost a function
 * invocation per view. Reading it here keeps the surrounding page static.
 */
function AddToWatchlistButton({ mediaType, tmdbId }: Props) {
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  // `undefined` while loading, `null` when signed out. Nothing renders until
  // both sign-in and shelf state are known: showing "Add to shelf" while the
  // lookup was still in flight meant a quick click could land just after the
  // label flipped to "Remove from shelf" and take the title off instead.
  //
  // The button owns this state rather than waiting for the server: a refetch
  // of the page comes back with the pre-click markup, so relying on it made
  // the click look like it did nothing until a manual reload.
  const [onShelf, setOnShelf] = useState<boolean | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const resync = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    // Only the newest lookup may write state, so a slow earlier one can't
    // overwrite a newer answer.
    let latest = 0;

    async function sync() {
      const run = ++latest;
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active || run !== latest) return;

      if (!user) {
        setOnShelf(null);
        return;
      }

      // RLS already scopes to the caller; the explicit user_id filter keeps the
      // index lookup narrow. maybeSingle avoids the error .single() throws when
      // the item simply isn't on the list yet.
      const { data, error: lookupError } = await supabase
        .from("watchlist_items")
        .select("status")
        .eq("user_id", user.id)
        .eq("tmdb_id", tmdbId)
        .eq("media_type", mediaType)
        .maybeSingle();

      if (!active || run !== latest || lookupError) return;
      setOnShelf(!!data);
    }

    resync.current = sync;
    sync();

    // PendingAddCompleter may add this very title after sign-in.
    window.addEventListener(SHELF_CHANGED_EVENT, sync);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      // The initial session is the one sync() just read on mount; reading it
      // again only started a second lookup racing the first.
      if (event === "INITIAL_SESSION") return;
      sync();
    });

    return () => {
      active = false;
      window.removeEventListener(SHELF_CHANGED_EVENT, sync);
      subscription.unsubscribe();
    };
  }, [mediaType, tmdbId]);

  if (onShelf === undefined) {
    return null;
  }

  /**
   * "Add to shelf" opens a menu of starting statuses. Signed out, each choice
   * leads to sign-up, and the title and status are remembered and added once
   * they've signed in (PendingAddCompleter), even after confirming their email.
   */
  const addMenu = (item: (status: WatchStatus) => React.ReactNode) => (
    // Not modal: a modal menu marks the rest of the page aria-hidden while
    // it's open, which hides the page's landmarks and heading from assistive
    // tech for no gain on a three-item menu. Focus still moves into the menu
    // and Escape closes it.
    <DropdownMenu modal={false}>
      {/* No aria-label: the accessible name is the visible text, so
          voice-control users can say exactly what they see (WCAG 2.5.3). */}
      <DropdownMenuTrigger asChild>
        <Button
          disabled={pending}
          // Matches TrailerButton, which sits beside this on both detail
          // pages and defaults to lg.
          size="lg"
          variant="outline"
        >
          <BookPlus className="mr-1.5 h-4 w-4" />
          Add to shelf
          <ChevronDown className="ml-1 h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">
          Add as
        </DropdownMenuLabel>
        {ADD_TO_SHELF_STATUSES.map(item)}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (onShelf === null) {
    return addMenu((status) => (
      <DropdownMenuItem asChild key={status}>
        <Link
          href={`/signup?next=${encodeURIComponent(pathname)}`}
          onClick={() => savePendingAdd(mediaType, tmdbId, status)}
        >
          {WATCH_STATUS_LABELS[status]}
        </Link>
      </DropdownMenuItem>
    ));
  }

  /** Runs a shelf write, saying why it failed and re-reading the real state. */
  const write = (action: () => Promise<void>) => {
    startTransition(async () => {
      setError(null);
      try {
        await action();
      } catch (actionError) {
        // Say why (e.g. the free-tier limit) and re-read the real state, so
        // the label never claims a change that didn't happen.
        setError(
          actionError instanceof Error
            ? actionError.message
            : "Could not update your shelf. Try again."
        );
        await resync.current();
      }
    });
  };

  const add = (status: WatchStatus) =>
    write(async () => {
      const { error: addError } = await addToWatchlist(
        tmdbId,
        mediaType,
        status
      );
      if (addError) throw new Error(addError);
      setOnShelf(true);
    });

  const remove = () =>
    write(async () => {
      await removeFromWatchlist(tmdbId, mediaType);
      setOnShelf(false);
    });

  return (
    <div className="flex flex-col gap-2">
      {onShelf ? (
        <Button disabled={pending} onClick={remove} size="lg">
          <BookMarked className="mr-1.5 h-4 w-4" />
          Remove from shelf
        </Button>
      ) : (
        addMenu((status) => (
          <DropdownMenuItem key={status} onSelect={() => add(status)}>
            {WATCH_STATUS_LABELS[status]}
          </DropdownMenuItem>
        ))
      )}
      {error && (
        <p className="text-destructive max-w-xs text-sm" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

AddToWatchlistButton.displayName = "AddToWatchlistButton";

export { AddToWatchlistButton };
