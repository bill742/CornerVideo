import type { MediaType } from "@/types";

import { AisleSwitch } from "./aisle-switch";

interface Props {
  active: MediaType;
}

/**
 * The heading and Movies / TV Shows switch for /movies and /tv.
 *
 * These used to be two buttons toggling state on the homepage, so neither
 * shelf had an address. As links, each aisle is its own indexable page
 * ("Upcoming Movies & Release Dates", "TV Premiere Dates") that can be
 * shared and bookmarked. The heading is server-rendered; the switch reads
 * the member's hidden kind in the browser (see AisleSwitch).
 */
function BrowseHeader({ active }: Props) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <h1 className="font-display text-4xl font-semibold tracking-wide md:text-5xl">
          Browse the aisles
        </h1>
        <p className="text-muted-foreground mt-1">
          What&apos;s new, what&apos;s coming, and what everyone&apos;s renting.
        </p>
      </div>
      <AisleSwitch active={active} />
    </div>
  );
}

BrowseHeader.displayName = "BrowseHeader";

export { BrowseHeader };
