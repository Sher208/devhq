-- Phase 3 persistence. Delivery remains disabled until a verified runtime adapter exists.
CREATE TABLE agent_sessions (
  space_id uuid NOT NULL REFERENCES project_spaces(id),
  id uuid NOT NULL,
  provider text NOT NULL CHECK (length(provider) BETWEEN 1 AND 100),
  external_id text NOT NULL CHECK (length(external_id) BETWEEN 1 AND 500),
  state text NOT NULL CHECK (state IN ('active', 'ended', 'unknown')),
  capabilities jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(capabilities) = 'object'),
  PRIMARY KEY (space_id, id),
  UNIQUE (space_id, provider, external_id)
);
CREATE TABLE approval_requests (
  space_id uuid NOT NULL,
  id uuid NOT NULL,
  session_id uuid NOT NULL,
  external_id text NOT NULL CHECK (length(external_id) BETWEEN 1 AND 500),
  state text NOT NULL CHECK (state IN ('pending', 'decided', 'stale')),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (space_id, id),
  FOREIGN KEY (space_id, session_id) REFERENCES agent_sessions(space_id, id),
  UNIQUE (space_id, session_id, external_id)
);
CREATE TABLE approval_decisions (
  space_id uuid NOT NULL,
  request_id uuid NOT NULL,
  actor_id text NOT NULL CHECK (length(actor_id) BETWEEN 1 AND 200),
  choice text NOT NULL CHECK (choice IN ('approve_once', 'decline')),
  delivery_state text NOT NULL CHECK (delivery_state IN ('not_sent', 'sending', 'delivered', 'uncertain')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (space_id, request_id),
  FOREIGN KEY (space_id, request_id) REFERENCES approval_requests(space_id, id)
);
CREATE TABLE audit_events (
  id uuid PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES project_spaces(id),
  event_type text NOT NULL,
  correlation_id uuid NOT NULL,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (space_id, id)
);
CREATE TABLE notifications (
  id uuid PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES project_spaces(id),
  event_id uuid NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (space_id, event_id),
  FOREIGN KEY (space_id, event_id) REFERENCES audit_events(space_id, id)
);
CREATE TABLE notification_deliveries (
  notification_id uuid NOT NULL REFERENCES notifications(id),
  channel text NOT NULL,
  destination text NOT NULL,
  state text NOT NULL CHECK (state IN ('pending', 'sending', 'delivered', 'uncertain', 'failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz,
  PRIMARY KEY (notification_id, channel, destination)
);
