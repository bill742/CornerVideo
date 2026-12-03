import Image from "next/image";
import Link from "next/link";

import { Tv } from "lucide-react";

import type { TVSeasonSummary } from "@/types";

interface Props {
  season: TVSeasonSummary;
  showId: number;
}

/** A season's poster, name and episode count, linking to its page. */
function SeasonCard({ season, showId }: Props) {
  return (
    <Link
      className="group space-y-1"
      href={`/tv/${showId}/season/${season.season_number}`}
    >
      <div className="bg-muted relative aspect-2/3 overflow-hidden rounded-sm">
        {season.poster_path ? (
          <Image
            alt={season.name}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            fill
            // Tracks the grid: 3 columns, then 4 at sm, 5 at md.
            sizes="(min-width: 1280px) 240px, (min-width: 768px) 20vw, (min-width: 640px) 25vw, 33vw"
            src={`${process.env.NEXT_PUBLIC_API_IMAGE_PATH}w185${season.poster_path}`}
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Tv className="text-muted-foreground h-6 w-6" />
          </div>
        )}
      </div>
      <p className="truncate text-xs font-medium group-hover:underline">
        {season.name}
      </p>
      <p className="text-muted-foreground text-xs">
        {season.episode_count} ep.
      </p>
    </Link>
  );
}

SeasonCard.displayName = "SeasonCard";

export { SeasonCard };
