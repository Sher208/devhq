-- Apply inside a migration-managed transaction to a dedicated DevHQ database.
CREATE TABLE project_spaces (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);
