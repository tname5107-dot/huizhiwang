-- 033: 学习计划 + 诊断会话表
-- 依赖：users 表已存在

-- 更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 学习计划主表
CREATE TABLE IF NOT EXISTS learning_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(50) NOT NULL,
  grade VARCHAR(20) NOT NULL,
  textbook_version VARCHAR(100),
  current_score JSONB,
  target_score INTEGER,
  available_time JSONB,
  learning_style VARCHAR(20),
  diagnosis_report JSONB,
  plan_content JSONB,
  progress JSONB DEFAULT '{"completedNodes":[],"currentNode":null,"stuckNodes":[]}',
  progress_history JSONB DEFAULT '[]',
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft','active','completed','archived')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_learning_plans_user ON learning_plans(user_id);
CREATE INDEX IF NOT EXISTS idx_learning_plans_status ON learning_plans(status);
CREATE INDEX IF NOT EXISTS idx_learning_plans_subject ON learning_plans(subject);
CREATE INDEX IF NOT EXISTS idx_learning_plans_diagnosis ON learning_plans USING GIN (diagnosis_report);
CREATE INDEX IF NOT EXISTS idx_learning_plans_content ON learning_plans USING GIN (plan_content);

DROP TRIGGER IF EXISTS update_learning_plans_updated_at ON learning_plans;
CREATE TRIGGER update_learning_plans_updated_at
    BEFORE UPDATE ON learning_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 诊断会话表
CREATE TABLE IF NOT EXISTS planner_diagnosis_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES learning_plans(id) ON DELETE SET NULL,
  profile_snapshot JSONB,
  messages JSONB DEFAULT '[]',
  diagnosis_stage VARCHAR(10) DEFAULT 'open' CHECK (diagnosis_stage IN ('open','module','ability','habit','done')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_diag_sessions_user ON planner_diagnosis_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_diag_sessions_plan ON planner_diagnosis_sessions(plan_id);

DROP TRIGGER IF EXISTS update_diag_sessions_updated_at ON planner_diagnosis_sessions;
CREATE TRIGGER update_diag_sessions_updated_at
    BEFORE UPDATE ON planner_diagnosis_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
