CREATE TABLE IF NOT EXISTS review_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  action VARCHAR(20) NOT NULL,
  from_status VARCHAR(15),
  to_status VARCHAR(15) NOT NULL,
  operator_id UUID REFERENCES users(id),
  operator_type VARCHAR(10) CHECK (operator_type IN ('auto','manual')),
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_review_logs_content ON review_logs(content_id);
CREATE INDEX idx_review_logs_time ON review_logs(created_at DESC);
