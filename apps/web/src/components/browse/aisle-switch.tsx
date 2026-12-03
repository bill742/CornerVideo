"use client";

import { useEffect } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Clapperboard, Tv } from "lucide-react";

import { browsePath } from "@/lib/browse-preferences-cookies";
import { useHiddenMedia } from "@/lib/use-hidden-media";
import type { MediaType } from "@/types";

const AISLES = [
  { href: "/movies", icon: Clapperboard, key: "movie", label: "Movies" },
  { href: "/tv", icon: Tv, key: "tv", label: "TV Shows" },
] as const;

interface Props {
  active: MediaType;
}

/**
 * The Movies / TV Shows switch on /movies and /tv. A member who has hidden
 * one kind (Membership → Preferences) gets no switch, and is moved from the
 * hidden aisle to the other one.
 */
function AisleSwitch({ active }: Props) {
  const hidden = useHiddenMedia();
  const router = useRouter();

  useEffect(() => {
    if (hidden === active) router.replace(browsePath(hidden));
  }, [active, hidden, router]);

  if (hidden) return null;

  return (
    <nav aria-label="Aisles">
      <ul className="bg-card flex w-fit gap-1 rounded-sm border p-1">
        {AISLES.map(({ href, icon: Icon, key, label }) => {
          const current = key === active;
          return (
            <li key={key}>
              <Link
                aria-current={current ? "page" : undefined}
                className={`flex items-center gap-2 rounded-sm px-4 py-2 text-sm font-semibold no-underline transition-colors ${
                  current
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                href={href}
              >
                <Icon aria-hidden className="h-4 w-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

AisleSwitch.displayName = "AisleSwitch";

export { AisleSwitch };
