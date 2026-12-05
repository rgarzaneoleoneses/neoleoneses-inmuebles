-- Only after exporting the reminder log. This drops delivery history.
BEGIN;
DROP TABLE IF EXISTS listing_reminders;
COMMIT;
