CREATE TABLE github_field_intents (
  id uuid PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES project_spaces(id),
  repository_id uuid NOT NULL REFERENCES github_repositories(id),
  actor_id text NOT NULL,
  issue_number integer NOT NULL CHECK (issue_number > 0),
  field_name text NOT NULL,
  value text NOT NULL,
  state text NOT NULL CHECK (state IN ('claimed','uncertain','applied','not_applied')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX github_field_one_unresolved ON github_field_intents(repository_id,issue_number,field_name) WHERE state IN ('claimed','uncertain');
