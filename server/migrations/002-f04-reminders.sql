-- Apply after 001-f04-state.sql. No mail or scheduler is activated by this migration.
BEGIN;
CREATE TABLE IF NOT EXISTS listing_reminders (
 id uuid PRIMARY KEY, listing uuid NOT NULL REFERENCES listings(id),
 cycle_key text NOT NULL, recipient text NOT NULL, due_date date NOT NULL,
 created timestamptz NOT NULL DEFAULT now(), sent timestamptz,
 attempts integer NOT NULL DEFAULT 0, last_error text,
 UNIQUE(listing,cycle_key)
);
CREATE INDEX IF NOT EXISTS listing_reminders_pending ON listing_reminders(created) WHERE sent IS NULL;
COMMIT;
