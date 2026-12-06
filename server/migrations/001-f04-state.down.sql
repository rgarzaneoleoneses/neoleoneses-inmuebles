-- After 002 rollback, and only if no listing has an F04-only state.
BEGIN;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM listings WHERE state IN ('pausado','vendido','rentado')) THEN
   RAISE EXCEPTION 'F04 states still present; resolve or restore the backup before rollback';
 END IF;
END $$;
ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_state_check;
ALTER TABLE listings ADD CONSTRAINT listings_state_check CHECK (state IN ('borrador','publicado','retirado'));
COMMIT;
