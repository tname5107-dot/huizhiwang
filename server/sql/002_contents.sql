CREATE TABLE IF NOT EXISTS contents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type VARCHAR(20) NOT NULL CHECK (content_type IN ('knowledge','community','collaboration','news')),
  title VARCHAR(200) NOT NULL,
  summary TEXT,
  body TEXT,
  extra JSONB DEFAULT '{}',
  tags TEXT[] DEFAULT '{}',
  author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source VARCHAR(10) NOT NULL CHECK (source IN ('user','admin','crawler')),
  status VARCHAR(15) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','flagged','withdrawn','rejected','appealing','claimed','completed')),
  likes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  bookmarks_count INTEGER DEFAULT 0,
  views_count INTEGER DEFAULT 0,
  hotness FLOAT DEFAULT 0,
  featured BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  published_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ
);

CREATE INDEX idx_contents_status ON contents(status);
CREATE INDEX idx_contents_type_status ON contents(content_type, status);
CREATE INDEX idx_contents_author ON contents(author_id);
CREATE INDEX idx_contents_hotness ON contents(hotness DESC);
CREATE INDEX idx_contents_extra ON contents USING GIN (extra);
CREATE INDEX idx_contents_created ON contents(created_at DESC);
