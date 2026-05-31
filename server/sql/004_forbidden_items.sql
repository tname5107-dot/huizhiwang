CREATE TABLE IF NOT EXISTS forbidden_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  description TEXT,
  match_type VARCHAR(20) NOT NULL CHECK (match_type IN ('regex','phrase','condition')),
  match_value TEXT NOT NULL,
  created_by UUID REFERENCES users(id),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_forbidden_items_active ON forbidden_items(is_active);
