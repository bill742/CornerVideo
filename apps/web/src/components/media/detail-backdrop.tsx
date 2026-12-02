"use client";

import { getImageProps } from "next/image";

// A 1×1 transparent GIF. Phones pick this <source> instead of the backdrop, so
// they never download a picture they don't show.
const EMPTY_IMAGE =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

interface DetailBackdropProps {
  alt: string;
  /** TMDB backdrop path, e.g. "/abc.jpg". */
  path: string | null | undefined;
}

/**
 * The wide image at the top of a movie or TV page, from 768px up. Below that
 * it takes no space, and the poster and details move up into its place.
 *
 * Client component because getImageProps runs the custom TMDB loader, which is
 * a client module. A <picture> with a mobile <source>, rather than CSS
 * `hidden`, because a hidden <img> is still downloaded; and no `preload`,
 * because a preload link would fetch it on phones too.
 */
function DetailBackdrop({ alt, path }: DetailBackdropProps) {
  if (!path) return <div className="hidden h-[60vh] w-full md:block" />;

  const { props } = getImageProps({
    alt,
    fetchPriority: "high",
    fill: true,
    loading: "eager",
    // Spans the layout's content column, which caps at max-w-7xl less its
    // px-8 gutters.
    sizes: "(min-width: 1280px) 1216px, 100vw",
    src: `${process.env.NEXT_PUBLIC_API_IMAGE_PATH}original${path}`,
  });

  return (
    <div className="relative hidden h-[60vh] w-full md:block">
      <picture>
        <source media="(max-width: 767px)" srcSet={EMPTY_IMAGE} />
        <img {...props} alt={alt} className="object-cover" />
      </picture>
      <div className="from-background via-background/80 to-background/20 absolute inset-0 bg-linear-to-t" />
    </div>
  );
}

DetailBackdrop.displayName = "DetailBackdrop";

export { DetailBackdrop };
