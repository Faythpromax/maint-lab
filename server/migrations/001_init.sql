CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('manager', 'technician'))
);

CREATE TABLE assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  location text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  asset_id uuid NOT NULL REFERENCES assets(id),
  assigned_to uuid NOT NULL REFERENCES users(id),
  created_by uuid NOT NULL REFERENCES users(id),
  status text NOT NULL CHECK (status IN ('assigned', 'in_progress', 'submitted', 'approved')),
  due_at timestamptz NOT NULL,
  revision integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES inspections(id),
  storage_key text NOT NULL UNIQUE,
  mime_type text NOT NULL,
  size_bytes integer NOT NULL,
  width integer,
  height integer,
  brightness numeric,
  analysis_version text,
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE inspection_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES inspections(id),
  actor_id uuid NOT NULL REFERENCES users(id),
  from_status text,
  to_status text NOT NULL,
  reason text,
  request_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE action_receipts (
  user_id uuid NOT NULL REFERENCES users(id),
  action text NOT NULL,
  request_id text NOT NULL,
  payload_hash text NOT NULL,
  target_revision integer,
  status integer NOT NULL,
  result jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, action, request_id)
);

CREATE INDEX inspections_assigned_to_idx ON inspections (assigned_to);
CREATE INDEX inspection_events_inspection_idx ON inspection_events (inspection_id, created_at);
CREATE INDEX photos_inspection_idx ON photos (inspection_id);
