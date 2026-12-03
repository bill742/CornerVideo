"use client";

import { useOptimistic, useState, useTransition } from "react";

import Image from "next/image";

import {
  CheckCircle2,
  ChevronDown,
  Circle,
  Clock,
  ListChecks,
  Star,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import {
  markEpisodeWatched,
  markSeasonWatched,
  unmarkEpisodeWatched,
} from "@/lib/actions/episodes";
import { cn, parseDate } from "@/lib/utils";
import type { TVEpisode } from "@/types";

interface EpisodeListProps {
  episodes: TVEpisode[];
  isLoggedIn: boolean;
  seasonNumber: number;
  showTmdbId: number;
  watchedEpisodes: number[];
}

function EpisodeList({
  episodes,
  isLoggedIn,
  seasonNumber,
  showTmdbId,
  watchedEpisodes,
}: EpisodeListProps) {
  const [optimisticWatched, addOptimistic] = useOptimistic(
    new Set(watchedEpisodes),
    // A number toggles one episode; an array marks all of them watched.
    (state, change: number | number[]) => {
      const next = new Set(state);
      if (Array.isArray(change)) {
        for (const episodeNumber of change) next.add(episodeNumber);
      } else if (next.has(change)) {
        next.delete(change);
      } else {
        next.add(change);
      }
      return next;
    }
  );
  const [, startTransition] = useTransition();
  const [markingAll, startMarkAll] = useTransition();
  // Episodes whose details are open. Everything shown comes from the season
  // response already loaded, so opening one costs no TMDB call.
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  // Episodes opened at least once. Their large still stays mounted after
  // closing, so it slides away with the panel instead of vanishing first, and
  // stills for episodes never opened are never downloaded.
  const [opened, setOpened] = useState<Set<number>>(new Set());

  const toggleDetails = (episodeNumber: number) => {
    setOpened((prev) => new Set(prev).add(episodeNumber));
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(episodeNumber)) next.delete(episodeNumber);
      else next.add(episodeNumber);
      return next;
    });
  };

  const allWatched =
    episodes.length > 0 &&
    episodes.every((episode) => optimisticWatched.has(episode.episode_number));

  const markAll = () => {
    if (!isLoggedIn || allWatched) return;
    const episodeNumbers = episodes.map((episode) => episode.episode_number);
    startMarkAll(async () => {
      addOptimistic(episodeNumbers);
      await markSeasonWatched(showTmdbId, seasonNumber, episodeNumbers);
    });
  };

  const toggle = (episodeNumber: number) => {
    if (!isLoggedIn) return;
    const isWatched = optimisticWatched.has(episodeNumber);
    startTransition(async () => {
      addOptimistic(episodeNumber);
      if (isWatched) {
        await unmarkEpisodeWatched(showTmdbId, seasonNumber, episodeNumber);
      } else {
        await markEpisodeWatched(showTmdbId, seasonNumber, episodeNumber);
      }
    });
  };

  return (
    <div className="space-y-4">
      {isLoggedIn && episodes.length > 0 && (
        <Button disabled={allWatched || markingAll} onClick={markAll}>
          {allWatched ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <ListChecks className="h-4 w-4" />
          )}
          {allWatched ? "All episodes watched" : "Mark all as watched"}
        </Button>
      )}
      <div className="divide-border divide-y">
        {episodes.map((episode) => {
          const watched = optimisticWatched.has(episode.episode_number);
          const open = expanded.has(episode.episode_number);
          const detailsId = `episode-${episode.id}-details`;
          return (
            <div
              key={episode.id}
              className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
            >
              {/* Still / placeholder */}
              <div className="bg-muted relative h-18 w-32 shrink-0 overflow-hidden rounded-md">
                {episode.still_path ? (
                  <Image
                    src={`${process.env.NEXT_PUBLIC_API_IMAGE_PATH}w300${episode.still_path}`}
                    alt={episode.name}
                    fill
                    // Fixed w-32 container at every breakpoint.
                    sizes="128px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Circle className="text-muted-foreground h-6 w-6" />
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <button
                      aria-controls={detailsId}
                      aria-expanded={open}
                      className="group hover:text-primary inline-flex items-start gap-1 text-left transition-colors"
                      onClick={() => toggleDetails(episode.episode_number)}
                      type="button"
                    >
                      <span>
                        <span className="text-muted-foreground text-sm">
                          E{episode.episode_number}
                        </span>{" "}
                        <span className="font-medium">{episode.name}</span>
                      </span>
                      <ChevronDown
                        aria-hidden
                        className={cn(
                          "text-muted-foreground mt-1 h-4 w-4 shrink-0 transition-transform",
                          open && "rotate-180"
                        )}
                      />
                    </button>
                    {watched && (
                      // The tape's been returned. Decorative: the button
                      // beside it already announces the watched state.
                      <span
                        aria-hidden
                        className="font-display border-new-release text-new-release ml-2 inline-block -rotate-6 rounded-sm border-2 px-1.5 text-xs font-semibold tracking-wider uppercase"
                      >
                        Returned
                      </span>
                    )}
                  </div>
                  {isLoggedIn && (
                    <button
                      onClick={() => toggle(episode.episode_number)}
                      aria-label={watched ? "Mark unwatched" : "Mark watched"}
                      className="shrink-0 transition-colors"
                    >
                      {watched ? (
                        <CheckCircle2 className="text-new-release h-5 w-5" />
                      ) : (
                        <Circle className="text-muted-foreground hover:text-foreground h-5 w-5" />
                      )}
                    </button>
                  )}
                </div>

                <div className="text-muted-foreground flex items-center gap-3 text-xs">
                  {episode.air_date && (
                    <span>
                      {/* An explicit locale, so the server render and the
                        browser format the date the same way. */}
                      {parseDate(episode.air_date).toLocaleDateString("en-CA", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  )}
                  {episode.runtime && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {episode.runtime}m
                    </span>
                  )}
                </div>

                {/* The two-line preview and the details panel slide in
                  opposite directions, animating each one's grid row between
                  0fr and 1fr (an animatable stand-in for height: auto).
                  Whichever is closed is also invisible, which hides it from
                  screen readers and the tab order once the slide ends. */}
                {episode.overview && (
                  <div
                    aria-hidden={open}
                    className={cn(
                      "grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out motion-reduce:transition-none",
                      open
                        ? "invisible grid-rows-[0fr] opacity-0"
                        : "visible grid-rows-[1fr] opacity-100"
                    )}
                  >
                    <p className="text-muted-foreground line-clamp-2 min-h-0 overflow-hidden text-sm">
                      {episode.overview}
                    </p>
                  </div>
                )}

                <div
                  className={cn(
                    "grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out motion-reduce:transition-none",
                    open
                      ? "visible grid-rows-[1fr] opacity-100"
                      : "invisible grid-rows-[0fr] opacity-0"
                  )}
                  id={detailsId}
                  inert={!open}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div className="space-y-3 pt-2">
                      {opened.has(episode.episode_number) &&
                        episode.still_path && (
                          <div className="bg-muted relative aspect-video w-full max-w-xl overflow-hidden rounded-md">
                            <Image
                              alt=""
                              className="object-cover"
                              fill
                              sizes="(max-width: 640px) 100vw, 576px"
                              src={`${process.env.NEXT_PUBLIC_API_IMAGE_PATH}w780${episode.still_path}`}
                            />
                          </div>
                        )}
                      <p className="text-muted-foreground text-sm">
                        {episode.overview || "No synopsis yet."}
                      </p>
                      {episode.vote_average > 0 && (
                        <p className="text-muted-foreground flex items-center gap-1 text-xs">
                          <Star aria-hidden className="h-3 w-3" />
                          {episode.vote_average.toFixed(1)}
                          <span className="sr-only"> out of 10</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

EpisodeList.displayName = "EpisodeList";

export { EpisodeList };
