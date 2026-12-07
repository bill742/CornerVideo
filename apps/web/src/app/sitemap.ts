import type { MetadataRoute } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://cornervideo.app";

/**
 * Only the stable entry points. Detail pages are deliberately absent — they are
 * disallowed in robots.ts, and listing tens of thousands of TMDB-backed URLs
 * would invite exactly the crawl volume that exhausted the function allowance.
 */
function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      changeFrequency: "daily",
      lastModified: new Date(),
      priority: 1,
      // Same form as the canonical and og:url: origin plus "/".
      url: new URL("/", siteUrl).href,
    },
    // The browse aisles: index pages, crawlable even though robots.ts blocks
    // the detail pages under them ("/movies/" doesn't match "/movies").
    ...["/movies", "/tv"].map((path) => ({
      changeFrequency: "daily" as const,
      lastModified: new Date(),
      priority: 0.8,
      url: new URL(path, siteUrl).href,
    })),
    {
      changeFrequency: "monthly",
      priority: 0.5,
      url: new URL("/pricing", siteUrl).href,
    },
    ...["/privacy", "/terms"].map((path) => ({
      changeFrequency: "yearly" as const,
      priority: 0.3,
      url: new URL(path, siteUrl).href,
    })),
  ];
}

export default sitemap;
