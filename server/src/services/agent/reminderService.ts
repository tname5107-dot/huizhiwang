// server/src/services/agent/reminderService.ts — 学习提醒生成
import { pool } from '../../db/pool.js'
import { getRecommendations } from './recommendationService.js'

/** 每日摘要生成（6AM 定时任务调用） */
export async function generateDailyDigest(userId: string): Promise<void> {
  try {
    // 去重检查：同一用户今天是否已有 daily_digest
    const { rows: existing } = await pool.query(
      `SELECT id FROM learning_reminders
       WHERE user_id = $1 AND type = 'daily_digest'
         AND created_at > NOW() - INTERVAL '24 hours'`,
      [userId]
    )
    if (existing.length > 0) return

    const recs = await getRecommendations(userId, 5)
    if (recs.length === 0) return

    const titles = recs.map(r => r.title).join('、')
    const relatedIds = recs.map(r => r.id)

    await pool.query(
      `INSERT INTO learning_reminders (user_id, type, title, body, related_content_ids)
       VALUES ($1, 'daily_digest', '今日学习推荐', $2, $3)`,
      [userId, `为你精选了 ${recs.length} 篇内容：${titles}`, relatedIds]
    )
  } catch (err) {
    console.error(`generateDailyDigest failed for user ${userId}:`, err)
  }
}

/** 新内容匹配提醒（事件驱动，contentService 发布钩子触发） */
export async function createContentMatchReminder(
  userId: string,
  contentId: string,
  reason: string
): Promise<void> {
  try {
    // 去重检查
    const { rows: existing } = await pool.query(
      `SELECT id FROM learning_reminders
       WHERE user_id = $1 AND type = 'new_content'
         AND $2 = ANY(related_content_ids)
         AND created_at > NOW() - INTERVAL '24 hours'`,
      [userId, contentId]
    )
    if (existing.length > 0) return

    // 取内容标题
    const { rows: [content] } = await pool.query(
      'SELECT title FROM contents WHERE id = $1',
      [contentId]
    )

    await pool.query(
      `INSERT INTO learning_reminders (user_id, type, title, body, related_content_ids)
       VALUES ($1, 'new_content', '你可能感兴趣的新内容', $2, $3)`,
      [userId, reason, [contentId]]
    )
  } catch (err) {
    console.error(`createContentMatchReminder failed for user ${userId}:`, err)
  }
}

/** 复习提醒检查（6AM 定时任务调用） */
export async function checkReviewNudge(userId: string): Promise<void> {
  try {
    // 查询最近一次 AI 对话时间
    const { rows } = await pool.query(
      `SELECT MAX(created_at) AS last_chat
       FROM ai_messages
       WHERE conversation_id IN (
         SELECT id FROM ai_conversations WHERE user_id = $1
       ) AND role = 'user'`,
      [userId]
    )
    if (!rows[0]?.last_chat) return

    const lastChat = new Date(rows[0].last_chat)
    const now = new Date()
    const diffDays = (now.getTime() - lastChat.getTime()) / (1000 * 60 * 60 * 24)

    if (diffDays < 3) return

    // 检查是否有可复习的记忆
    const { rows: memories } = await pool.query(
      `SELECT id FROM user_memories
       WHERE user_id = $1 AND importance > 0.3
       ORDER BY last_accessed_at ASC NULLS FIRST LIMIT 1`,
      [userId]
    )
    if (memories.length === 0) return

    // 去重检查
    const { rows: existing } = await pool.query(
      `SELECT id FROM learning_reminders
       WHERE user_id = $1 AND type = 'review_nudge'
         AND created_at > NOW() - INTERVAL '24 hours'`,
      [userId]
    )
    if (existing.length > 0) return

    await pool.query(
      `INSERT INTO learning_reminders (user_id, type, title, body)
       VALUES ($1, 'review_nudge', '📖 学习提醒', '你已经 ${Math.floor(diffDays)} 天没有复习了，是否继续之前的学习？')`,
      [userId]
    )
  } catch (err) {
    console.error(`checkReviewNudge failed for user ${userId}:`, err)
  }
}

/** 连续学习奖励提醒 */
export async function createStreakReminder(userId: string, streakDays: number): Promise<void> {
  try {
    const { rows: existing } = await pool.query(
      `SELECT id FROM learning_reminders
       WHERE user_id = $1 AND type = 'streak'
         AND created_at > NOW() - INTERVAL '24 hours'`,
      [userId]
    )
    if (existing.length > 0) return

    await pool.query(
      `INSERT INTO learning_reminders (user_id, type, title, body)
       VALUES ($1, 'streak', '🔥 连续学习', '你已连续学习 ${streakDays} 天，继续保持！')`,
      [userId]
    )
  } catch (err) {
    console.error(`createStreakReminder failed for user ${userId}:`, err)
  }
}
