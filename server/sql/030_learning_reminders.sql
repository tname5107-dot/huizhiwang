-- 030_learning_reminders: 学习提醒表（主动智能体）
CREATE TABLE IF NOT EXISTS learning_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(32) NOT NULL CHECK (type IN ('daily_digest','new_content','review_nudge','streak')),
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  related_content_ids UUID[] DEFAULT '{}',
  is_read BOOLEAN DEFAULT FALSE,
  is_dismissed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reminders_user_unread
  ON learning_reminders(user_id, created_at DESC)
  WHERE is_read = FALSE AND is_dismissed = FALSE;
