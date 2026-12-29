-- 029_user_profiles: 用户画像表（主动智能体）
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interest_tags TEXT[] DEFAULT '{}',
  knowledge_gaps TEXT[] DEFAULT '{}',
  preferred_subjects TEXT[] DEFAULT '{}',
  activity_level REAL DEFAULT 0,
  total_questions INT DEFAULT 0,
  total_conversations INT DEFAULT 0,
  last_active_at TIMESTAMPTZ,
  streak_days INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);
