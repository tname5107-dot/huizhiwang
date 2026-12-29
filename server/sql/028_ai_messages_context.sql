-- 028_ai_messages_context: AI 消息上下文状态 + 对话锚定
ALTER TABLE ai_messages
  ADD COLUMN IF NOT EXISTS context_state JSONB DEFAULT NULL;

ALTER TABLE ai_conversations
  ADD COLUMN IF NOT EXISTS context_content_id UUID DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS context_type VARCHAR(32) DEFAULT NULL;
