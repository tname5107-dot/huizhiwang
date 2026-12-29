-- 027_knowledge_edges: 内容↔问题↔用户 知识关联图
CREATE TABLE IF NOT EXISTS knowledge_edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type VARCHAR(32) NOT NULL,
  source_id UUID NOT NULL,
  target_type VARCHAR(32) NOT NULL,
  target_id UUID NOT NULL,
  edge_type VARCHAR(32) NOT NULL,
  weight REAL DEFAULT 0.5,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_edges_source ON knowledge_edges(source_type, source_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_edges_target ON knowledge_edges(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_edges_edge_type ON knowledge_edges(edge_type);
