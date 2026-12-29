-- 021_knowledge_chunks: Enable pgvector + knowledge chunks table for AI Q&A RAG
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding VECTOR(1024),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_content_id ON knowledge_chunks(content_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_module ON knowledge_chunks ((metadata->>'module'));

-- HNSW index for fast ANN search via cosine distance
-- m=16 (default connections per layer), ef_construction=200 (build-time search depth)
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding ON knowledge_chunks
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 200);
