CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES users(id),
  reason VARCHAR(100) NOT NULL,
  detail TEXT,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','auto_confirmed','auto_cleared','manual_confirmed','manual_cleared')),
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(content_id, reporter_id)
);

CREATE INDEX idx_reports_content ON reports(content_id);
CREATE INDEX idx_reports_status ON reports(status);
