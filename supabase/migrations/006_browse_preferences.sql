-- ─── Browse preferences ──────────────────────────────────────────────────────
--
-- Membership preferences shared by the web and mobile apps (issue #77), kept
-- on profiles beside region and theme:
--
--   • start_page    — where a member lands after signing in: Movies, TV or
--                     My Shelf
--   • hidden_media  — Movies or TV, for members who track only one; NULL
--                     shows both
--   • show_specials — whether a show's Specials (season 0) are listed; off
--                     by default, as the web app has always hidden them
--
-- The values are BROWSE_START_PAGES and MediaType in
-- packages/shared/src/browse-preferences.ts: change them together.
-- Members already have UPDATE on their own row (migration 001).

ALTER TABLE public.profiles
  ADD COLUMN start_page    TEXT    NOT NULL DEFAULT 'movie'
                                   CHECK (start_page IN ('movie', 'tv', 'shelf')),
  ADD COLUMN hidden_media  TEXT    CHECK (hidden_media IN ('movie', 'tv')),
  ADD COLUMN show_specials BOOLEAN NOT NULL DEFAULT false,
  -- Landing on the aisle you've hidden would be a dead end.
  ADD CONSTRAINT profiles_start_page_not_hidden
    CHECK (hidden_media IS NULL OR start_page <> hidden_media);
