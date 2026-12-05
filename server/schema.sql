CREATE TABLE IF NOT EXISTS accounts (
 id uuid PRIMARY KEY, email text UNIQUE NOT NULL, name text NOT NULL DEFAULT '',
 kind text NOT NULL DEFAULT 'Asesor', phone text NOT NULL DEFAULT '', verified boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS codes (email text PRIMARY KEY, hash text NOT NULL, expires timestamptz NOT NULL, attempts integer NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions (hash text PRIMARY KEY, owner uuid NOT NULL REFERENCES accounts, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS limits (bucket text PRIMARY KEY, count integer NOT NULL, expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS listings (
 id uuid PRIMARY KEY, owner uuid NOT NULL REFERENCES accounts, state text NOT NULL CHECK(state IN ('borrador','publicado','pausado','vendido','rentado','retirado')),
 details jsonb NOT NULL, photos jsonb NOT NULL, revision integer NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS listings_owner ON listings(owner);
CREATE TABLE IF NOT EXISTS listing_reminders (
 id uuid PRIMARY KEY, listing uuid NOT NULL REFERENCES listings(id),
 cycle_key text NOT NULL, recipient text NOT NULL, due_date date NOT NULL,
 created timestamptz NOT NULL DEFAULT now(), sent timestamptz,
 attempts integer NOT NULL DEFAULT 0, last_error text,
 UNIQUE(listing,cycle_key)
);
CREATE INDEX IF NOT EXISTS listing_reminders_pending ON listing_reminders(created) WHERE sent IS NULL;
CREATE TABLE IF NOT EXISTS leads (
 id uuid PRIMARY KEY, listing uuid NOT NULL REFERENCES listings, visitor text NOT NULL, phone text NOT NULL, email text,
 action text NOT NULL, consent text NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 recipient text NOT NULL, message text NOT NULL, sent timestamptz
);
CREATE INDEX IF NOT EXISTS leads_pending ON leads(created) WHERE sent IS NULL;
