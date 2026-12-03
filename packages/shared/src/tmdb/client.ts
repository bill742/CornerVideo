import type {
  CastAndCrew,
  Movie,
  MultiSearchItem,
  Person,
  PersonMovieCredit,
  PersonTVCredit,
  TVSeason,
  TVShow,
  Video,
} from "../types";

/** How far back a release still counts as "current" for the home rows. */
const RELEASE_WINDOW_DAYS = 45;

function releaseWindow(): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - RELEASE_WINDOW_DAYS);

  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

/** How far ahead the TV "Coming Soon" row looks for premieres. */
const UPCOMING_TV_DAYS = 90;

/** A Date as YYYY-MM-DD in the device's own time zone (not UTC). */
function localDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * The discover/tv query behind the TV "Coming Soon" row. TMDB has no upcoming
 * TV list, so this asks for English-language shows whose first episode airs
 * from tomorrow to UPCOMING_TV_DAYS out, most popular first; callers then
 * re-sort soonest first. Sorting by date alone fills the row with obscure
 * listings, and without the language filter about half of it is shows most
 * members can't watch here.
 *
 * Only brand-new shows: a returning show's new season keeps its original
 * first_air_date, so it never matches.
 *
 * Exported so the web app's own loader builds the identical query.
 */
export function upcomingTVSearchParams(now = new Date()): URLSearchParams {
  const from = new Date(now);
  from.setDate(from.getDate() + 1);
  const to = new Date(now);
  to.setDate(to.getDate() + UPCOMING_TV_DAYS);

  return new URLSearchParams({
    "first_air_date.gte": localDateString(from),
    "first_air_date.lte": localDateString(to),
    include_adult: "false",
    language: "en-US",
    page: "1",
    sort_by: "popularity.desc",
    with_original_language: "en",
  });
}

/** Soonest premiere first, for the TV "Coming Soon" row. */
export function sortByFirstAirDate(shows: TVShow[]): TVShow[] {
  return [...shows].sort((a, b) =>
    (a.first_air_date ?? "").localeCompare(b.first_air_date ?? ""),
  );
}

// ─── Configuration ────────────────────────────────────────────────────────────

export interface TmdbClientConfig {
  /**
   * Where TMDB reads are sent. Either TMDB itself
   * ("https://api.themoviedb.org/3") or a proxy that forwards to it and holds
   * the credential server-side ("https://example.com/api/tmdb").
   */
  baseUrl: string;
  /**
   * Authorization header value, e.g. "Bearer <token>". Omit when `baseUrl`
   * points at a proxy that authenticates on our behalf — a client that cannot
   * keep a secret should not be given one.
   */
  bearerToken?: string;
  /** TMDB image base, e.g. "https://image.tmdb.org/t/p/". */
  imageBase: string;
}

/**
 * Framework-agnostic TMDB client shared across apps (web + mobile).
 *
 * Deliberately free of any framework coupling: no React `cache()`, no
 * `process.env` reads. Pass config in so each app can wire its own env vars
 * (`NEXT_PUBLIC_*` on web, `EXPO_PUBLIC_*` on mobile). Loaders return `null` on
 * failure rather than throwing — same contract as the web data loaders.
 */
export function createTmdbClient({
  baseUrl,
  bearerToken,
  imageBase,
}: TmdbClientConfig) {
  const headers: Record<string, string> = {
    accept: "application/json",
  };

  if (bearerToken) {
    headers.Authorization = bearerToken;
  }

  async function fetchApi<T>(url: string): Promise<T | null> {
    try {
      const response = await fetch(url, { headers, method: "GET" });
      if (!response.ok) {
        console.error(
          `TMDB request failed: ${response.status} ${response.statusText}`,
        );
        return null;
      }
      return (await response.json()) as T;
    } catch (error) {
      console.error("TMDB fetch error:", error);
      return null;
    }
  }

  async function fetchApiList<T>(url: string): Promise<T[] | null> {
    const result = await fetchApi<{ results: T[] }>(url);
    return result?.results ?? null;
  }

  /**
   * The YouTube key of a title's official trailer (or teaser), or null. The
   * rules match web's getMovieTrailer / getTVTrailer, so both apps show the
   * same video: movies also require a 1080p upload, shows don't.
   */
  async function trailerKey(
    path: string,
    requireHd: boolean,
  ): Promise<string | null> {
    const videos = await fetchApiList<Video>(
      `${baseUrl}/${path}/videos?language=en-US`,
    );
    const trailer = videos?.find(
      (video) =>
        video.site === "YouTube" &&
        (video.type === "Trailer" || video.type === "Teaser") &&
        video.official === true &&
        (!requireHd || video.size === 1080),
    );
    return trailer?.key ?? null;
  }

  /** TMDB release types: 2 and 3 are theatrical (limited and wide), 4 is digital. */
  function discoverByReleaseType(
    region: string,
    releaseTypes: string,
  ): Promise<Movie[] | null> {
    const { from, to } = releaseWindow();
    const query = new URLSearchParams({
      include_adult: "false",
      language: "en-US",
      page: "1",
      region,
      "release_date.gte": from,
      "release_date.lte": to,
      sort_by: "popularity.desc",
      with_release_type: releaseTypes,
    });

    return fetchApiList<Movie>(`${baseUrl}/discover/movie?${query}`);
  }

  return {
    /** Build a full image URL from a TMDB path, e.g. imageUrl(poster_path, "w500"). */
    imageUrl(path: string | null, size = "w500"): string | null {
      if (!path) return null;
      return `${imageBase}${size}${path}`;
    },

    getMovie(id: number | string): Promise<Movie | null> {
      return fetchApi<Movie>(`${baseUrl}/movie/${id}?language=en-US`);
    },

    getMovieCredits(
      id: number | string,
    ): Promise<{ cast: CastAndCrew[]; crew: CastAndCrew[] } | null> {
      return fetchApi(`${baseUrl}/movie/${id}/credits?language=en-US`);
    },

    /** YouTube key of the movie's official trailer, or null if it has none. */
    getMovieTrailer(id: number | string): Promise<string | null> {
      return trailerKey(`movie/${id}`, true);
    },

    getNowPlayingMovies(region: string): Promise<Movie[] | null> {
      return fetchApiList<Movie>(
        `${baseUrl}/movie/now_playing?language=en-US&page=1&region=${region}`,
      );
    },

    /**
     * The "In Theatres" and "New on Digital" home rows. A film with both a
     * theatrical and a digital release inside the window is returned by both
     * queries, so theatrical wins and is removed from digital.
     */
    async getReleaseRows(
      region: string,
    ): Promise<{ digital: Movie[]; theatrical: Movie[] } | null> {
      const [theatrical, digital] = await Promise.all([
        discoverByReleaseType(region, "2|3"),
        discoverByReleaseType(region, "4"),
      ]);

      if (!theatrical || !digital) return null;

      const inCinemas = new Set(theatrical.map((movie) => movie.id));

      return {
        digital: digital.filter((movie) => !inCinemas.has(movie.id)),
        theatrical,
      };
    },

    /** "Coming Soon": upcoming movies releasing tomorrow or later, soonest first. */
    async getUpcomingMovies(region: string): Promise<Movie[] | null> {
      const results = await fetchApiList<Movie>(
        `${baseUrl}/movie/upcoming?language=en-US&page=1&region=${region}`,
      );
      if (!results) return null;

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);

      return results
        .filter(
          (movie) =>
            movie.release_date && new Date(movie.release_date) >= tomorrow,
        )
        .sort(
          (a, b) =>
            new Date(a.release_date).getTime() -
            new Date(b.release_date).getTime(),
        );
    },

    getTrendingMovies(): Promise<Movie[] | null> {
      return fetchApiList<Movie>(
        `${baseUrl}/trending/movie/week?language=en-US`,
      );
    },

    // ─── TV ─────────────────────────────────────────────────────────────────

    getTrendingTV(): Promise<TVShow[] | null> {
      return fetchApiList<TVShow>(`${baseUrl}/trending/tv/week?language=en-US`);
    },

    /** "Coming Soon" for TV: new shows premiering soon. See upcomingTVSearchParams. */
    async getUpcomingTV(): Promise<TVShow[] | null> {
      const shows = await fetchApiList<TVShow>(
        `${baseUrl}/discover/tv?${upcomingTVSearchParams()}`,
      );
      return shows && sortByFirstAirDate(shows);
    },

    getOnTheAirTV(region: string): Promise<TVShow[] | null> {
      return fetchApiList<TVShow>(
        `${baseUrl}/tv/on_the_air?language=en-US&page=1&region=${region}`,
      );
    },

    getTVShow(id: number | string): Promise<TVShow | null> {
      return fetchApi<TVShow>(`${baseUrl}/tv/${id}?language=en-US`);
    },

    getTVSeason(
      id: number | string,
      seasonNumber: number | string,
    ): Promise<TVSeason | null> {
      return fetchApi<TVSeason>(
        `${baseUrl}/tv/${id}/season/${seasonNumber}?language=en-US`,
      );
    },

    getTVCredits(
      id: number | string,
    ): Promise<{ cast: CastAndCrew[]; crew: CastAndCrew[] } | null> {
      return fetchApi(`${baseUrl}/tv/${id}/credits?language=en-US`);
    },

    /** YouTube key of the show's official trailer, or null if it has none. */
    getTVTrailer(id: number | string): Promise<string | null> {
      return trailerKey(`tv/${id}`, false);
    },

    // ─── People ─────────────────────────────────────────────────────────────

    getPerson(id: number | string): Promise<Person | null> {
      return fetchApi<Person>(`${baseUrl}/person/${id}?language=en-US`);
    },

    getPersonMovieCredits(id: number | string): Promise<{
      cast: PersonMovieCredit[];
      crew: PersonMovieCredit[];
    } | null> {
      return fetchApi(`${baseUrl}/person/${id}/movie_credits?language=en-US`);
    },

    getPersonTVCredits(
      id: number | string,
    ): Promise<{ cast: PersonTVCredit[]; crew: PersonTVCredit[] } | null> {
      return fetchApi(`${baseUrl}/person/${id}/tv_credits?language=en-US`);
    },

    // ─── Search ─────────────────────────────────────────────────────────────

    /** Multi-search across movies and TV (people are filtered out). */
    async multiSearch(term: string): Promise<MultiSearchItem[] | null> {
      const results = await fetchApiList<MultiSearchItem>(
        `${baseUrl}/search/multi?query=${encodeURIComponent(
          term,
        )}&include_adult=false&language=en-US&page=1`,
      );
      return (
        results?.filter(
          (r) => r.media_type === "movie" || r.media_type === "tv",
        ) ?? null
      );
    },
  };
}

export type TmdbClient = ReturnType<typeof createTmdbClient>;
