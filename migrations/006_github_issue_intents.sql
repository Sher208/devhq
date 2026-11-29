-- A claimed create is never automatically replayed, including after a crash.
CREATE TABLE github_issue_intents (
  id uuid PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES project_spaces(id),
  repository_id uuid NOT NULL REFERENCES github_repositories(id),
  actor_id text NOT NULL,
  draft_hash text NOT NULL,
  state text NOT NULL CHECK (state IN ('pending','claimed','uncertain','created')),
  issue_number integer CHECK (issue_number > 0),
  issue_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((state = 'created') = (issue_number IS NOT NULL AND issue_url IS NOT NULL))
);
CREATE UNIQUE INDEX github_issue_intents_issue ON github_issue_intents (repository_id, issue_number) WHERE issue_number IS NOT NULL;
