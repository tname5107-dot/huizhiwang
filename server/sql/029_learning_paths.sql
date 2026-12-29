-- 029_learning_paths: AI 学习路径规划
-- 存储 AI 生成的结构化学习路径及用户进度

CREATE TABLE IF NOT EXISTS learning_paths (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  topic TEXT NOT NULL,
  description TEXT,
  difficulty TEXT DEFAULT 'intermediate' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  -- nodes: [{id, label, type(concept|skill|resource), description, contentIds[], estimatedMinutes}]
  nodes JSONB NOT NULL DEFAULT '[]',
  -- edges: [{source, target, relation(prerequisite|related|next)}]
  edges JSONB NOT NULL DEFAULT '[]',
  -- progress: {completedNodes: string[], currentNode: string, startedAt, completedAt}
  progress JSONB NOT NULL DEFAULT '{"completedNodes": [], "currentNode": null}',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  source_content_ids INTEGER[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_paths_user ON learning_paths(user_id);
CREATE INDEX IF NOT EXISTS idx_learning_paths_status ON learning_paths(status);
