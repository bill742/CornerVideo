import Link from "next/link";

import { Button } from "@/components/ui/button";

import { browsePath } from "@/lib/browse-preferences-cookies";
import { useHiddenMedia } from "@/lib/use-hidden-media";

import { Search } from "./search";
import { UserMenu } from "./user-menu";

interface HeaderContentProps {
  /** Called after a search or a nav click, so the mobile sheet can close. */
  onSearchSubmit?: () => void;
}

function HeaderContent({ onSearchSubmit }: HeaderContentProps = {}) {
  // A member who hides movies browses TV (Membership → Preferences).
  const hidden = useHiddenMedia();

  return (
    <>
      {/* The logo goes to "/", the landing page; members are sent on to
          their start page by the middleware, but this is the direct way to
          Browse. */}
      <Button asChild className="justify-start" variant="ghost">
        <Link href={browsePath(hidden)} onClick={onSearchSubmit}>
          Browse
        </Link>
      </Button>
      <Search onSubmit={onSearchSubmit} />
      <UserMenu onNavigate={onSearchSubmit} />
    </>
  );
}

HeaderContent.displayName = "HeaderContent";

export { HeaderContent };
