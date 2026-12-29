-- 031_figures: 历史名人堂 — 名人元数据、资料来源、知识片段（向量化）
CREATE TABLE IF NOT EXISTS figures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  name_en VARCHAR(100),
  era VARCHAR(50),
  fields JSONB DEFAULT '[]',
  avatar VARCHAR(500),
  bio TEXT,
  quotes JSONB DEFAULT '[]',
  system_prompt TEXT,
  search_keywords JSONB DEFAULT '[]',
  status VARCHAR(20) DEFAULT 'draft',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_figures_status ON figures(status);
CREATE INDEX IF NOT EXISTS idx_figures_fields ON figures USING GIN (fields);
CREATE INDEX IF NOT EXISTS idx_figures_name ON figures USING GIN (to_tsvector('simple', name));

CREATE TABLE IF NOT EXISTS figure_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  figure_id UUID NOT NULL REFERENCES figures(id) ON DELETE CASCADE,
  source_type VARCHAR(30) NOT NULL,
  title VARCHAR(300),
  url VARCHAR(1000),
  raw_text TEXT,
  weight INTEGER DEFAULT 5,
  chunk_count INTEGER DEFAULT 0,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_figure_sources_figure_id ON figure_sources(figure_id);
CREATE INDEX IF NOT EXISTS idx_figure_sources_type ON figure_sources(source_type);

CREATE TABLE IF NOT EXISTS figure_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  figure_id UUID NOT NULL REFERENCES figures(id) ON DELETE CASCADE,
  source_id UUID REFERENCES figure_sources(id) ON DELETE SET NULL,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding VECTOR(1024),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_figure_chunks_figure_id ON figure_chunks(figure_id);
CREATE INDEX IF NOT EXISTS idx_figure_chunks_source_id ON figure_chunks(source_id);

-- HNSW index for fast ANN search via cosine distance on figure chunks
CREATE INDEX IF NOT EXISTS idx_figure_chunks_embedding ON figure_chunks
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 200);
