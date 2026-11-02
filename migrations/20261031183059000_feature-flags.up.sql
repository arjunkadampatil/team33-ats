-- Runtime feature flags. Change a value with an UPDATE, no deploy needed.
CREATE TABLE feature_flags (
  name       text PRIMARY KEY,
  value      boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Inserted here, not in the seed, so make seed (which truncates other tables) keeps it.
INSERT INTO feature_flags (name, value) VALUES ('example_flag', false);
