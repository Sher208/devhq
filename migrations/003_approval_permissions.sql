CREATE TABLE space_actors (
  space_id uuid NOT NULL REFERENCES project_spaces(id),
  actor_id text NOT NULL CHECK (length(actor_id) BETWEEN 1 AND 200),
  can_decide boolean NOT NULL DEFAULT false,
  PRIMARY KEY (space_id, actor_id)
);
ALTER TABLE approval_requests ADD COLUMN allowed_choices text[] NOT NULL DEFAULT ARRAY['decline']::text[];
ALTER TABLE approval_requests ADD CONSTRAINT approval_choices_valid CHECK (
  cardinality(allowed_choices) BETWEEN 1 AND 2 AND
  allowed_choices <@ ARRAY['approve_once', 'decline']::text[] AND
  array_position(allowed_choices, NULL) IS NULL
);
