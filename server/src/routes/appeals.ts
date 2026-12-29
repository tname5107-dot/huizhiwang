import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'

export const appealsRouter = Router()

appealsRouter.get('/', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.id, a.content_id AS "contentId", a.user_id AS "userId",
              a.reason, a.status,
              a.reviewed_at AS "reviewedAt", a.created_at AS "createdAt",
              c.title, c.content_type AS "contentType"
       FROM appeals a JOIN contents c ON a.content_id = c.id
       WHERE a.user_id = $1
       ORDER BY a.created_at DESC
       LIMIT 30`,
      [req.user!.userId]
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取申诉记录失败' })
  }
})

appealsRouter.post('/', authenticate, async (req, res) => {
  try {
    const { content_id, reason } = req.body
    if (!content_id || !reason?.trim()) { res.status(400).json({ error: '参数不完整' }); return }

    // Verify content is in an appealable state AND belongs to current user
    const { rows: [content] } = await pool.query(
      "SELECT id, status, author_id FROM contents WHERE id = $1 AND status IN ('rejected', 'withdrawn', 'hidden', 'deleted', 'appealing')",
      [content_id]
    )
    if (!content) { res.status(400).json({ error: '只能对被驳回、已撤回、隐藏或已删除的内容申诉' }); return }

    // Check for existing pending appeal
    const { rows: [existingAppeal] } = await pool.query(
      "SELECT id FROM appeals WHERE content_id = $1 AND status = 'pending'",
      [content_id]
    )
    if (existingAppeal) { res.status(409).json({ error: '该内容已有待处理的申诉' }); return }
    if (content.author_id !== req.user!.userId) { res.status(403).json({ error: '只能申诉自己的内容' }); return }

    // Create appeal and update status
    const { rows: [appeal] } = await pool.query(
      `INSERT INTO appeals (content_id, user_id, reason) VALUES ($1, $2, $3) RETURNING *`,
      [content_id, req.user!.userId, reason.trim()]
    )

    await pool.query("UPDATE contents SET status = 'appealing', updated_at = now() WHERE id = $1", [content_id])

    await pool.query(
      `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
       VALUES ($1, 'appeal', $2, 'appealing', $3, 'manual', $4)`,
      [content_id, content.status, req.user!.userId, reason.trim()]
    )

    res.json(appeal)
  } catch (err) {
    console.error('POST /api/appeals error:', err)
    res.status(500).json({ error: '申诉失败' })
  }
})
