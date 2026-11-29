CREATE TABLE github_priority_intents (
  id uuid PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES project_spaces(id),
  repository_id uuid NOT NULL REFERENCES github_repositories(id),
  actor_id text NOT NULL,
  issue_number integer NOT NULL CHECK (issue_number > 0),
  priority text NOT NULL CHECK (priority IN ('P0','P1','P2','P3')),
  state text NOT NULL CHECK (state IN ('claimed','uncertain','applied','not_applied')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX github_priority_one_unresolved ON github_priority_intents(repository_id,issue_number) WHERE state IN ('claimed','uncertain');
