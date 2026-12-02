import { useEffect, useState } from "react";
import * as WebBrowser from "expo-web-browser";
import { Pressable, Text } from "react-native";
import type { MediaType } from "@moviewatchlist/shared";

import { tmdb } from "@/lib/tmdb";

interface TrailerButtonProps {
  mediaType: MediaType;
  tmdbId: number;
}

/**
 * "Watch Trailer" on a movie or TV screen, opening the title's official
 * YouTube trailer in the in-app browser. It looks the trailer up itself, so the
 * screen doesn't wait on it, and renders nothing until one is found or when
 * the title has none.
 *
 * The in-app browser rather than an embedded player: expo-web-browser is
 * already in the app, so this needs no new native module or dev build.
 */
function TrailerButton({ mediaType, tmdbId }: TrailerButtonProps) {
  // Tagged with the title it belongs to, so a key from the previous title is
  // ignored while the next one loads, without resetting state in the effect.
  const [found, setFound] = useState<{ for: string; key: string | null }>();
  const forTitle = `${mediaType}:${tmdbId}`;

  useEffect(() => {
    let active = true;
    const lookup =
      mediaType === "movie"
        ? tmdb.getMovieTrailer(tmdbId)
        : tmdb.getTVTrailer(tmdbId);
    lookup.then((key) => {
      if (active) setFound({ for: `${mediaType}:${tmdbId}`, key });
    });
    return () => {
      active = false;
    };
  }, [mediaType, tmdbId]);

  const trailerKey = found?.for === forTitle ? found.key : null;
  if (!trailerKey) return null;

  return (
    <Pressable
      accessibilityRole="button"
      className="h-12 items-center justify-center rounded-md border border-line bg-surface active:opacity-80"
      onPress={() =>
        WebBrowser.openBrowserAsync(
          `https://www.youtube.com/watch?v=${trailerKey}`,
        )
      }
    >
      <Text className="text-base font-semibold text-fg">Watch Trailer</Text>
    </Pressable>
  );
}

TrailerButton.displayName = "TrailerButton";

export { TrailerButton };
