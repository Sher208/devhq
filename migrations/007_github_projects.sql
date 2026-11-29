-- One configured GitHub Project per registered repository; GitHub owns field values.
CREATE TABLE github_repository_projects (
  repository_id uuid PRIMARY KEY REFERENCES github_repositories(id),
  project_owner text NOT NULL,
  project_number integer NOT NULL CHECK (project_number > 0),
  configured_at timestamptz NOT NULL DEFAULT now()
);
