-- 025_source_items: Source collection + candidate questions for column pipeline V2
-- Phase 2: automated question inflow → distillation → human selection → V1 generation

-- Raw collected items from all platforms
CREATE TABLE IF NOT EXISTS source_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source VARCHAR(50) NOT NULL,           -- 'rss' | 'arxiv' | 'semantic_scholar' | 'qq_channel' | 'baidu_zhidao' | ...
  raw_id VARCHAR(500) NOT NULL,          -- platform-specific unique ID (URL or API ID)
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  url TEXT,
  author_name VARCHAR(200),
  like_count INTEGER DEFAULT 0,
  comment_count INTEGER DEFAULT 0,
  collected_at TIMESTAMPTZ DEFAULT NOW(),
  metadata JSONB DEFAULT '{}',
  content_hash VARCHAR(64),              -- MD5(content) for exact dedup
  embedding VECTOR(1024),                -- bge-m3 embedding for semantic dedup
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(source, raw_id)
);

CREATE INDEX IF NOT EXISTS idx_source_items_source ON source_items(source);
CREATE INDEX IF NOT EXISTS idx_source_items_collected ON source_items(collected_at DESC);
CREATE INDEX IF NOT EXISTS idx_source_items_hash ON source_items(content_hash);
CREATE INDEX IF NOT EXISTS idx_source_items_embedding ON source_items
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 200);

-- Distilled candidate questions (after dedup + clustering + scoring)
CREATE TABLE IF NOT EXISTS candidate_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,                 -- the distilled question
  cluster_id VARCHAR(100),               -- AI聚类标签 (e.g. "高中数学", "考研英语")
  cluster_label VARCHAR(200),            -- human-readable cluster name
  hot_score INTEGER DEFAULT 0,           -- 0-100 composite score
  frequency_score INTEGER DEFAULT 0,     -- 0-40: how often this question appears
  engagement_score INTEGER DEFAULT 0,    -- 0-25: normalized likes/comments
  relevance_score INTEGER DEFAULT 0,     -- 0-20: AI-judged student relevance
  freshness_score INTEGER DEFAULT 0,     -- 0-15: time decay
  source_count INTEGER DEFAULT 1,        -- how many source_items contributed
  source_ids UUID[] DEFAULT '{}',        -- links to source_items
  selected_at TIMESTAMPTZ,               -- when admin selected for generation
  status VARCHAR(20) DEFAULT 'pending',  -- 'pending' | 'selected' | 'generating' | 'completed' | 'dismissed'
  generated_content_id UUID,             -- link to contents table after V1 pipeline
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_candidate_questions_status ON candidate_questions(status);
CREATE INDEX IF NOT EXISTS idx_candidate_questions_score ON candidate_questions(hot_score DESC);
CREATE INDEX IF NOT EXISTS idx_candidate_questions_cluster ON candidate_questions(cluster_id);
