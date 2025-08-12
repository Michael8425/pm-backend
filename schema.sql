-- Enable uuid generator
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Projects
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  sponsor TEXT,
  manager TEXT,
  priority TEXT,
  required_date DATE,
  status TEXT DEFAULT 'Initiation',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Project Charter
CREATE TABLE IF NOT EXISTS project_charters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID UNIQUE NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  business_need TEXT,
  product_description TEXT,
  goals JSONB,
  constraints JSONB,
  approvers JSONB,
  signed_off BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Stakeholders
CREATE TABLE IF NOT EXISTS stakeholders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT,
  influence TEXT,
  information_needs TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Communications Plan
CREATE TABLE IF NOT EXISTS comms_plan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  stakeholder_id UUID REFERENCES stakeholders(id) ON DELETE SET NULL,
  channel TEXT,
  frequency TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Risks
CREATE TABLE IF NOT EXISTS risks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  probability SMALLINT CHECK (probability BETWEEN 1 AND 5),
  impact SMALLINT CHECK (impact BETWEEN 1 AND 5),
  exposure INTEGER GENERATED ALWAYS AS (probability * impact) STORED,
  trigger TEXT,
  mitigation TEXT,
  owner TEXT,
  status TEXT DEFAULT 'Open',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Work Breakdown Structure
CREATE TABLE IF NOT EXISTS wbs_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES wbs_items(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  deliverable BOOLEAN DEFAULT false,
  completion_criteria TEXT,
  sort_order INTEGER DEFAULT 0
);

-- Tasks / Schedule
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  wbs_id UUID REFERENCES wbs_items(id) ON DELETE SET NULL,
  assignee TEXT,
  effort_days NUMERIC(6,2),
  duration_days NUMERIC(6,2),
  start_date DATE,
  end_date DATE,
  predecessor_ids UUID[],
  status TEXT DEFAULT 'Planned'
);

-- Change Control
CREATE TABLE IF NOT EXISTS changes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  requested_by TEXT,
  type TEXT,
  impact JSONB,
  decision TEXT DEFAULT 'Proposed',
  decided_by TEXT,
  decided_at TIMESTAMPTZ
);

-- Meetings
CREATE TABLE IF NOT EXISTS meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  type TEXT,
  agenda TEXT,
  scheduled_at TIMESTAMPTZ,
  duration_mins INTEGER,
  minutes TEXT,
  attendees TEXT[]
);

-- Lessons Learned
CREATE TABLE IF NOT EXISTS lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  category TEXT,
  went_well TEXT,
  improve TEXT,
  actions TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Users (optional)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  password_hash TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
