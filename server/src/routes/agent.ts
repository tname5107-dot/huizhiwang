// Agent routes — 推荐、画像、提醒 API
import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import { pool } from '../db/pool.js'
import { getRecommendations } from '../services/agent/recommendationService.js'
import { buildUserProfile } from '../services/agent/analyticsService.js'

export const agentRouter = Router()

// GET /api/agent/recommendations — 获取个性化推荐
agentRouter.get('/recommendations', authenticate, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 20)
    const module = req.query.module as string | undefined
    const items = await getRecommendations(req.user!.userId, limit, module)
    res.json({ items })
  } catch (err) {
    console.error('GET /api/agent/recommendations error:', err)
    res.status(500).json({ error: '获取推荐失败' })
  }
})

// GET /api/agent/profile — 获取当前用户画像
agentRouter.get('/profile', authenticate, async (req, res) => {
  try {
    const { rows: [profile] } = await pool.query(
      `SELECT interest_tags AS "interestTags", knowledge_gaps AS "knowledgeGaps",
              preferred_subjects AS "preferredSubjects", activity_level AS "activityLevel",
              total_questions AS "totalQuestions", total_conversations AS "totalConversations",
              streak_days AS "streakDays", last_active_at AS "lastActiveAt"
       FROM user_profiles WHERE user_id = $1`,
      [req.user!.userId]
    )
    if (!profile) {
      res.json({
        interestTags: [],
        knowledgeGaps: [],
        preferredSubjects: [],
        activityLevel: 0,
        totalQuestions: 0,
        totalConversations: 0,
        streakDays: 0,
        lastActiveAt: null,
      })
      return
    }
    res.json(profile)
  } catch (err) {
    console.error('GET /api/agent/profile error:', err)
    res.status(500).json({ error: '获取画像失败' })
  }
})

// POST /api/agent/profile/refresh — 手动触发画像重建
agentRouter.post('/profile/refresh', authenticate, async (req, res) => {
  try {
    const profile = await buildUserProfile(req.user!.userId)
    res.json(profile)
  } catch (err) {
    console.error('POST /api/agent/profile/refresh error:', err)
    res.status(500).json({ error: '画像重建失败' })
  }
})

// GET /api/agent/reminders — 获取提醒列表
agentRouter.get('/reminders', authenticate, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 50)
    const { rows } = await pool.query(
      `SELECT id, user_id AS "userId", type, title, body,
              related_content_ids AS "relatedContentIds",
              is_read AS "isRead", is_dismissed AS "isDismissed",
              created_at AS "createdAt"
       FROM learning_reminders
       WHERE user_id = $1 AND is_dismissed = FALSE
       ORDER BY created_at DESC LIMIT $2`,
      [req.user!.userId, limit]
    )
    res.json({ items: rows })
  } catch (err) {
    console.error('GET /api/agent/reminders error:', err)
    res.status(500).json({ error: '获取提醒失败' })
  }
})

// POST /api/agent/reminders/:id/read — 标记提醒已读
agentRouter.post('/reminders/:id/read', authenticate, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE learning_reminders SET is_read = TRUE
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user!.userId]
    )
    if (rowCount === 0) {
      res.status(404).json({ error: '提醒不存在' })
      return
    }
    res.json({ ok: true })
  } catch (err) {
    console.error('POST /api/agent/reminders/:id/read error:', err)
    res.status(500).json({ error: '操作失败' })
  }
})

// POST /api/agent/reminders/:id/dismiss — 关闭提醒
agentRouter.post('/reminders/:id/dismiss', authenticate, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE learning_reminders SET is_dismissed = TRUE
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user!.userId]
    )
    if (rowCount === 0) {
      res.status(404).json({ error: '提醒不存在' })
      return
    }
    res.json({ ok: true })
  } catch (err) {
    console.error('POST /api/agent/reminders/:id/dismiss error:', err)
    res.status(500).json({ error: '操作失败' })
  }
})

// GET /api/agent/reminders/unread-count — 未读提醒数量
agentRouter.get('/reminders/unread-count', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT COUNT(*)::int AS count FROM learning_reminders
       WHERE user_id = $1 AND is_read = FALSE AND is_dismissed = FALSE`,
      [req.user!.userId]
    )
    res.json({ count: rows[0]?.count || 0 })
  } catch (err) {
    console.error('GET /api/agent/reminders/unread-count error:', err)
    res.status(500).json({ error: '获取未读数失败' })
  }
})
