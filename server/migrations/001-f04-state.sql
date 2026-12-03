-- Apply once before deploying F04 against an existing PostgreSQL database.
-- The source table remains untouched if the new constraint cannot be added.
BEGIN;
ALTER TABLE listings DROP CONSTRAINT IF EXISTS listings_state_check;
ALTER TABLE listings ADD CONSTRAINT listings_state_check
  CHECK (state IN ('borrador','publicado','pausado','vendido','rentado','retirado'));
COMMIT;
