CREATE TABLE IF NOT EXISTS listing_sources (
  owner uuid NOT NULL REFERENCES accounts(id),
  provider text NOT NULL CHECK (provider = 'nocnok'),
  code text NOT NULL,
  operation text NOT NULL CHECK (operation IN ('Venta', 'Renta')),
  listing uuid NOT NULL UNIQUE REFERENCES listings(id),
  last_seen timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner, provider, code, operation)
);
