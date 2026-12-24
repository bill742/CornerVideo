-- ─── Raise the free shelf limit from 25 to 100 ───────────────────────────────
-- Replaces the function from migration 003; its trigger stays as it is.
-- The limit (100) must match FREE_WATCHLIST_LIMIT in packages/shared/src/types.ts.
-- Premium here must match hasPremium() in packages/shared/src/premium.ts.

CREATE OR REPLACE FUNCTION public.enforce_watchlist_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  free_limit CONSTANT integer := 100;
  item_count integer;
BEGIN
  -- An upsert of a title already on the shelf fires this trigger too, before
  -- Postgres discovers the conflict and turns it into an update. It doesn't
  -- add a row, so it's always allowed.
  IF EXISTS (
    SELECT 1 FROM public.watchlist_items
    WHERE user_id = NEW.user_id
      AND tmdb_id = NEW.tmdb_id
      AND media_type = NEW.media_type
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.subscriptions
    WHERE user_id = NEW.user_id
      AND status IN ('active', 'trialing')
      AND (current_period_end IS NULL OR current_period_end > now())
  ) THEN
    RETURN NEW;
  END IF;

  -- Serialise this member's inserts so two concurrent adds at 99 titles can't
  -- both see room and end on 101. The lock lasts until the transaction ends.
  PERFORM pg_advisory_xact_lock(hashtextextended('watchlist:' || NEW.user_id::text, 0));

  SELECT count(*) INTO item_count
  FROM public.watchlist_items
  WHERE user_id = NEW.user_id;

  IF item_count >= free_limit THEN
    -- The apps match on this message to show their own limit copy.
    RAISE EXCEPTION 'watchlist_limit_reached'
      USING ERRCODE = 'P0001',
            DETAIL = format('Free accounts can keep %s titles.', free_limit);
  END IF;

  RETURN NEW;
END;
$$;
