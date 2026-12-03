"use client";

import { useShowSpecials } from "@/lib/use-hidden-media";

/**
 * Renders its children (the Specials season card) only for members who list
 * Specials (Membership → Preferences). The show page is cached for everyone,
 * so the choice is made in the browser from the preference cookie.
 */
function SpecialsOnly({ children }: { children: React.ReactNode }) {
  return useShowSpecials() ? children : null;
}

SpecialsOnly.displayName = "SpecialsOnly";

export { SpecialsOnly };
