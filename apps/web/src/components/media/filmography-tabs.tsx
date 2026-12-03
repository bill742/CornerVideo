"use client";

import { useState } from "react";

import { Clapperboard, Tv } from "lucide-react";

import { TabButton } from "@/components/tab-button";

import { useHiddenMedia } from "@/lib/use-hidden-media";
import type { MediaType } from "@/types";

interface FilmographyTabsProps {
  defaultTab: MediaType;
  /** Server-rendered sections; null when the person has none of that kind. */
  movies: React.ReactNode | null;
  tv: React.ReactNode | null;
}

/**
 * Movies / TV Shows switch for a person page, matching the home page's. The
 * sections arrive pre-rendered from the server, so switching costs nothing.
 * With credits of only one kind there is nothing to switch, so no toggle,
 * and a kind the member has hidden (Membership → Preferences) is left out.
 */
function FilmographyTabs({ defaultTab, movies, tv }: FilmographyTabsProps) {
  const [activeTab, setActiveTab] = useState<MediaType>(defaultTab);
  const hidden = useHiddenMedia();

  if (hidden) {
    const kept = hidden === "movie" ? tv : movies;
    return (
      kept ?? (
        <p className="text-muted-foreground">
          {hidden === "movie"
            ? "No TV credits. Movies are hidden in your preferences."
            : "No movie credits. TV is hidden in your preferences."}
        </p>
      )
    );
  }

  if (!movies || !tv) return movies ?? tv;

  return (
    <div className="space-y-12">
      <div className="bg-card flex w-fit gap-1 rounded-sm border p-1">
        <TabButton
          active={activeTab === "movie"}
          icon={<Clapperboard className="h-4 w-4" />}
          label="Movies"
          onClick={() => setActiveTab("movie")}
        />
        <TabButton
          active={activeTab === "tv"}
          icon={<Tv className="h-4 w-4" />}
          label="TV Shows"
          onClick={() => setActiveTab("tv")}
        />
      </div>

      {activeTab === "movie" ? movies : tv}
    </div>
  );
}

FilmographyTabs.displayName = "FilmographyTabs";

export { FilmographyTabs };
