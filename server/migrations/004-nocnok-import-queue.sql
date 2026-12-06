CREATE TABLE IF NOT EXISTS nocnok_import_queue (
  owner uuid NOT NULL REFERENCES accounts(id),
  code text NOT NULL CHECK (code ~ '^NN-[A-Z0-9-]{3,32}$'),
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','processing','imported','skipped')),
  claimed_at timestamptz,
  completed_at timestamptz,
  note text,
  PRIMARY KEY(owner,code)
);
CREATE INDEX IF NOT EXISTS nocnok_import_pending ON nocnok_import_queue(owner,state,code);
ALTER TABLE nocnok_import_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON nocnok_import_queue FROM anon, authenticated;
