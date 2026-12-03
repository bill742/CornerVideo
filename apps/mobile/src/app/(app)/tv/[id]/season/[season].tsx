import { useCallback, useEffect, useRef, useState } from "react";
import { Stack, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { TVEpisode, TVSeason } from "@moviewatchlist/shared";

import {
  getWatchedEpisodes,
  markEpisodeWatched,
  markSeasonWatched,
  syncShowWatchStatus,
  unmarkEpisodeWatched,
} from "@/lib/episodes";
import { useAuth } from "@/lib/auth-context";
import { useSignInPrompt } from "@/lib/sign-in-prompt";
import { tmdb } from "@/lib/tmdb";
import { useBrand } from "@/lib/theme";
import { VhsLoader } from "@/components/vhs-loader";

export default function SeasonScreen() {
  const { colors } = useBrand();
  const { id, season } = useLocalSearchParams<{ id: string; season: string }>();
  const insets = useSafeAreaInsets();
  const showId = Number(id);
  const seasonNumber = Number(season);

  const [data, setData] = useState<TVSeason | null>(null);
  const [watched, setWatched] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<Set<number>>(new Set());
  const [markingAll, setMarkingAll] = useState(false);
  // Episodes whose details are open. The season response already carries
  // them, so opening one costs no TMDB call.
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const toggleDetails = useCallback((episodeNumber: number) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(episodeNumber)) next.delete(episodeNumber);
      else next.add(episodeNumber);
      return next;
    });
  }, []);

  const { session } = useAuth();
  const { runWithAccount } = useSignInPrompt();
  const userId = session?.user.id ?? null;
  // Bumped by every tick, so a read that started before one can't undo its
  // optimistic update (sign-in re-reads while the resumed tick is in flight).
  const writes = useRef(0);

  // Keyed on the member too: signing in shows their progress, signing out
  // clears it. A guest has none.
  useEffect(() => {
    let active = true;
    const startedAt = writes.current;
    Promise.all([
      tmdb.getTVSeason(id, season),
      getWatchedEpisodes(showId, seasonNumber).catch(() => []),
    ]).then(([seasonResult, watchedNumbers]) => {
      if (!active) return;
      setData(seasonResult);
      if (writes.current === startedAt) setWatched(new Set(watchedNumbers));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id, season, seasonNumber, showId, userId]);

  const toggle = useCallback(
    async (episodeNumber: number) => {
      writes.current += 1;
      // A guest's ticks wait for sign-in (runWithAccount below), and they
      // could only see unticked episodes, so a resumed tick always marks.
      const isWatched = watched.has(episodeNumber);

      // Optimistic update; revert on failure.
      setWatched((prev) => {
        const next = new Set(prev);
        if (isWatched) next.delete(episodeNumber);
        else next.add(episodeNumber);
        return next;
      });
      setPending((prev) => new Set(prev).add(episodeNumber));

      try {
        if (isWatched) {
          await unmarkEpisodeWatched(showId, seasonNumber, episodeNumber);
        } else {
          await markEpisodeWatched(showId, seasonNumber, episodeNumber);
        }
        // Reconcile the show's watchlist status from episode progress.
        // Best-effort: a sync failure must not revert the episode mark.
        try {
          await syncShowWatchStatus(showId);
        } catch (error) {
          console.warn("Could not sync show watch status", error);
        }
      } catch {
        setWatched((prev) => {
          const next = new Set(prev);
          if (isWatched) next.add(episodeNumber);
          else next.delete(episodeNumber);
          return next;
        });
      } finally {
        setPending((prev) => {
          const next = new Set(prev);
          next.delete(episodeNumber);
          return next;
        });
      }
    },
    [seasonNumber, showId, watched],
  );

  const markAll = useCallback(async () => {
    if (!data) return;
    const episodeNumbers = data.episodes.map((e) => e.episode_number);
    if (episodeNumbers.length === 0) return;

    writes.current += 1;
    const previous = watched;
    setMarkingAll(true);
    // Optimistic: every episode in this season is now watched.
    setWatched(new Set([...previous, ...episodeNumbers]));

    try {
      await markSeasonWatched(showId, seasonNumber, episodeNumbers);
      try {
        await syncShowWatchStatus(showId);
      } catch (error) {
        console.warn("Could not sync show watch status", error);
      }
    } catch {
      setWatched(previous);
    } finally {
      setMarkingAll(false);
    }
  }, [data, seasonNumber, showId, watched]);

  const renderEpisode = useCallback(
    ({ item }: { item: TVEpisode }) => {
      const still = tmdb.imageUrl(item.still_path, "w300");
      const isWatched = watched.has(item.episode_number);
      const isPending = pending.has(item.episode_number);
      const isOpen = expanded.has(item.episode_number);
      const largeStill = isOpen ? tmdb.imageUrl(item.still_path, "w780") : null;
      const details = [
        item.runtime ? `${item.runtime} min` : null,
        item.vote_average > 0 ? `★ ${item.vote_average.toFixed(1)}` : null,
      ].filter(Boolean);

      return (
        <View className="px-4 py-3">
          <View className="flex-row gap-3">
            <Pressable
              accessibilityHint={isOpen ? undefined : "Shows the synopsis"}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              className="flex-1 flex-row gap-3 active:opacity-70"
              onPress={() => toggleDetails(item.episode_number)}
            >
              <View className="h-16 w-28 overflow-hidden rounded-md bg-line">
                {still ? (
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="cover"
                    source={{ uri: still }}
                    style={{ height: "100%", width: "100%" }}
                  />
                ) : null}
              </View>
              <View className="flex-1">
                <Text
                  className="text-sm font-semibold text-fg"
                  numberOfLines={isOpen ? undefined : 2}
                >
                  {item.episode_number}. {item.name}
                </Text>
                {item.air_date ? (
                  <Text className="mt-1 text-xs text-muted">
                    {item.air_date}
                  </Text>
                ) : null}
              </View>
              <Text
                className="self-center text-xs text-muted"
                importantForAccessibility="no"
              >
                {isOpen ? "▲" : "▼"}
              </Text>
            </Pressable>
            <Pressable
              accessibilityLabel={
                isWatched ? "Mark as unwatched" : "Mark as watched"
              }
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isWatched }}
              className="h-8 w-8 items-center justify-center self-center rounded-full border"
              disabled={isPending}
              onPress={() => runWithAccount(() => toggle(item.episode_number))}
              style={{
                backgroundColor: isWatched ? colors.accent : "transparent",
                borderColor: isWatched ? colors.accent : colors.muted,
              }}
            >
              {isPending ? (
                <ActivityIndicator
                  color={isWatched ? colors.bg : colors.primary}
                />
              ) : isWatched ? (
                <Text
                  className="text-base font-bold"
                  style={{ color: colors.bg }}
                >
                  ✓
                </Text>
              ) : null}
            </Pressable>
          </View>
          {isOpen ? (
            // Fades in while itemLayoutAnimation on the list grows this row
            // and slides the rows below down (and the reverse on close).
            // Reanimated skips both when the system's Reduce Motion is on.
            <Animated.View
              entering={FadeIn.duration(250)}
              exiting={FadeOut.duration(150)}
              style={{ gap: 8, marginTop: 12 }}
            >
              {largeStill ? (
                <Image
                  accessible={false}
                  cachePolicy="memory-disk"
                  contentFit="cover"
                  source={{ uri: largeStill }}
                  style={{
                    aspectRatio: 16 / 9,
                    borderRadius: 6,
                    width: "100%",
                  }}
                />
              ) : null}
              <Text className="text-sm leading-5 text-fg">
                {item.overview || "No synopsis yet."}
              </Text>
              {details.length > 0 ? (
                <Text className="text-xs text-muted">
                  {details.join(" · ")}
                </Text>
              ) : null}
            </Animated.View>
          ) : null}
        </View>
      );
    },
    [colors, expanded, pending, runWithAccount, toggle, toggleDetails, watched],
  );

  if (loading) {
    return (
      <View className="flex-1 bg-bg">
        <Stack.Screen options={{ headerShown: true, title: "" }} />
        <VhsLoader />
      </View>
    );
  }

  if (!data) {
    return (
      <View className="flex-1 items-center justify-center bg-bg px-6">
        <Stack.Screen options={{ headerShown: true, title: "Not found" }} />
        <Text className="text-center text-muted">
          We couldn&apos;t load this season.
        </Text>
      </View>
    );
  }

  const allWatched =
    data.episodes.length > 0 &&
    data.episodes.every((e) => watched.has(e.episode_number));

  return (
    <View className="flex-1 bg-bg">
      <Stack.Screen options={{ headerShown: true, title: data.name }} />
      <Animated.FlatList
        contentContainerStyle={{ paddingBottom: 32, paddingTop: 8 }}
        data={data.episodes}
        itemLayoutAnimation={LinearTransition.duration(250)}
        keyExtractor={(episode) => String(episode.id)}
        renderItem={renderEpisode}
        // A plain style: className isn't wired up for Reanimated's list.
        style={{ flex: 1 }}
      />

      {data.episodes.length > 0 ? (
        <View
          className="border-t border-line px-4 pt-3"
          style={{ paddingBottom: insets.bottom + 12 }}
        >
          <Pressable
            className="items-center justify-center rounded-md py-3.5 active:opacity-80"
            disabled={allWatched || markingAll}
            onPress={() => runWithAccount(markAll)}
            style={{
              backgroundColor: allWatched ? colors.line : colors.primary,
            }}
          >
            {markingAll ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text
                className="text-base font-semibold"
                style={{ color: allWatched ? colors.muted : colors.onPrimary }}
              >
                {allWatched ? "All episodes watched" : "Mark all as watched"}
              </Text>
            )}
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
