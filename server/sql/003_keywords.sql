CREATE TABLE IF NOT EXISTS keywords (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  word VARCHAR(100) NOT NULL UNIQUE,
  severity VARCHAR(10) NOT NULL CHECK (severity IN ('forbid','suspect','safe')),
  category VARCHAR(30),
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_keywords_severity ON keywords(severity);
CREATE INDEX idx_keywords_word ON keywords(word);
