CREATE TABLE github_dependency_intents (
  intent_id uuid NOT NULL REFERENCES github_issue_intents(id),
  dependency_number integer NOT NULL CHECK (dependency_number > 0),
  dependency_id bigint NOT NULL CHECK (dependency_id > 0),
  state text NOT NULL CHECK (state IN ('claimed','uncertain','applied','not_applied')),
  PRIMARY KEY (intent_id, dependency_number)
);
