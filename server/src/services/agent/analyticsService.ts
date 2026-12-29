// server/src/services/agent/analyticsService.ts — 用户画像构建与更新
import { pool } from '../../db/pool.js'
import type { UserProfile } from '../../types/agent.js'

/** 全量重建用户画像 */
export async function buildUserProfile(userId: string): Promise<UserProfile> {
  const tags = await extractInterestTags(userId)
  const gaps = await extractKnowledgeGaps(userId)
  const level = await calcActivityLevel(userId)
  const streak = await calcStreakDays(userId)
  const stats = await getActivityStats(userId)

  const { rows: [row] } = await pool.query(
    `INSERT INTO user_profiles (user_id, interest_tags, knowledge_gaps, preferred_subjects, activity_level, total_questions, total_conversations, last_active_at, streak_days, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       interest_tags = EXCLUDED.interest_tags,
       knowledge_gaps = EXCLUDED.knowledge_gaps,
       preferred_subjects = EXCLUDED.preferred_subjects,
       activity_level = EXCLUDED.activity_level,
       total_questions = EXCLUDED.total_questions,
       total_conversations = EXCLUDED.total_conversations,
       last_active_at = EXCLUDED.last_active_at,
       streak_days = EXCLUDED.streak_days,
       updated_at = NOW()
     RETURNING id, user_id AS "userId", interest_tags AS "interestTags",
       knowledge_gaps AS "knowledgeGaps", preferred_subjects AS "preferredSubjects",
       activity_level AS "activityLevel", total_questions AS "totalQuestions",
       total_conversations AS "totalConversations", last_active_at AS "lastActiveAt",
       streak_days AS "streakDays", updated_at AS "updatedAt"`,
    [userId, tags, gaps, [], level, stats.questions, stats.conversations, streak]
  )
  return row
}

/** 轻量活动更新（fire-and-forget 调用） */
export async function updateProfileOnActivity(
  userId: string,
  activityType: 'question' | 'conversation' | 'browse' | 'feedback'
): Promise<void> {
  try {
    const field = activityType === 'question' ? 'total_questions' : 'total_conversations'
    const incrementSql = activityType === 'question' || activityType === 'conversation'
      ? `${field} = COALESCE(user_profiles.${field}, 0) + 1` : ''

    await pool.query(
      `INSERT INTO user_profiles (user_id, last_active_at${activityType === 'question' || activityType === 'conversation' ? `, ${field}` : ''})
       VALUES ($1, NOW()${activityType === 'question' || activityType === 'conversation' ? ', 1' : ''})
       ON CONFLICT (user_id) DO UPDATE SET
         last_active_at = NOW()
         ${incrementSql ? `, ${incrementSql}` : ''},
         updated_at = NOW()`,
      [userId]
    )
  } catch (err) {
    console.error('updateProfileOnActivity failed:', err)
  }
}

/** 从 user_memories 提取兴趣标签（取 importance top 20） */
async function extractInterestTags(userId: string): Promise<string[]> {
  const { rows } = await pool.query(
    `SELECT content FROM user_memories
     WHERE user_id = $1 AND memory_type IN ('topic', 'preference')
     ORDER BY importance DESC LIMIT 20`,
    [userId]
  )
  // Simple keyword extraction: split content, take unique words length > 1
  const words = new Set<string>()
  for (const r of rows) {
    const content: string = r.content
    content.split(/[,，、\s]+/).forEach((w: string) => {
      const trimmed = w.trim()
      if (trimmed.length > 1 && trimmed.length < 10) words.add(trimmed)
    })
  }
  return Array.from(words).slice(0, 20)
}

/** 从 AI 对话历史提取知识缺口 */
async function extractKnowledgeGaps(userId: string): Promise<string[]> {
  const { rows } = await pool.query(
    `SELECT content FROM ai_messages
     WHERE conversation_id IN (
       SELECT id FROM ai_conversations WHERE user_id = $1
     ) AND role = 'user'
     ORDER BY created_at DESC LIMIT 50`,
    [userId]
  )
  // Simple gap detection: look for question patterns
  const gaps = new Set<string>()
  const questionPatterns = [/什么是(.{1,20})/, /如何(.{1,20})/, /怎么(.{1,20})/, /(.{1,20})是什么/]
  for (const r of rows) {
    for (const pattern of questionPatterns) {
      const match = (r.content as string).match(pattern)
      if (match) gaps.add(match[1].trim())
    }
  }
  return Array.from(gaps).slice(0, 10)
}

/** 计算活跃度（最近7天活动次数 × 衰减系数） */
async function calcActivityLevel(userId: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT COUNT(*) AS cnt FROM ai_messages
     WHERE conversation_id IN (
       SELECT id FROM ai_conversations WHERE user_id = $1
     ) AND created_at > NOW() - INTERVAL '7 days'`,
    [userId]
  )
  const count = parseInt(rows[0]?.cnt || '0', 10)
  // Normalize: 0-50+ messages → 0.0-1.0
  return Math.min(1, count / 50)
}

/** 计算连续活跃天数 */
async function calcStreakDays(userId: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT last_active_at, streak_days FROM user_profiles WHERE user_id = $1`,
    [userId]
  )
  if (!rows.length) return 1
  const lastActive = rows[0].last_active_at
  if (!lastActive) return 1

  const now = new Date()
  const last = new Date(lastActive)
  const diffHours = (now.getTime() - last.getTime()) / (1000 * 60 * 60)

  if (diffHours < 36) {
    // Within ~1.5 days → continue streak
    return (rows[0].streak_days || 0) + 1
  } else if (diffHours > 48) {
    // More than 2 days → reset streak
    return 1
  }
  return rows[0].streak_days || 1
}

/** 获取活动统计 */
async function getActivityStats(userId: string): Promise<{ questions: number; conversations: number }> {
  const { rows } = await pool.query(
    `SELECT
       COALESCE((SELECT COUNT(*) FROM ai_messages WHERE conversation_id IN (SELECT id FROM ai_conversations WHERE user_id = $1) AND role = 'user'), 0) AS questions,
       COALESCE((SELECT COUNT(*) FROM ai_conversations WHERE user_id = $1), 0) AS conversations`,
    [userId]
  )
  return {
    questions: parseInt(rows[0]?.questions || '0', 10),
    conversations: parseInt(rows[0]?.conversations || '0', 10),
  }
}
