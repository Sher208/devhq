-- GitHub remains authoritative for repository contents and issue data.
CREATE TABLE github_repositories (
  id uuid PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES project_spaces(id),
  owner text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX github_repositories_space_name ON github_repositories (space_id, lower(owner), lower(name));
