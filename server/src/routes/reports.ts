import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'

export const reportsRouter = Router()

reportsRouter.get('/', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT r.id, r.content_id AS "contentId", r.reporter_id AS "reporterId",
              r.reason, r.detail, r.status,
              r.reviewed_by AS "reviewedBy", r.reviewed_at AS "reviewedAt",
              r.created_at AS "createdAt",
              c.title, c.content_type AS "contentType"
       FROM reports r JOIN contents c ON r.content_id = c.id
       WHERE r.reporter_id = $1
       ORDER BY r.created_at DESC
       LIMIT 30`,
      [req.user!.userId]
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取举报记录失败' })
  }
})

reportsRouter.post('/', authenticate, async (req, res) => {
  try {
    const { content_id, reason, detail } = req.body
    if (!content_id || !reason) { res.status(400).json({ error: '参数不完整' }); return }

    const { rows: [content] } = await pool.query(
      "SELECT id FROM contents WHERE id = $1 AND status = 'published'",
      [content_id]
    )
    if (!content) { res.status(400).json({ error: '内容不存在或已被处理' }); return }

    try {
      const { rows: [report] } = await pool.query(
        `INSERT INTO reports (content_id, reporter_id, reason, detail)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [content_id, req.user!.userId, reason, detail || '']
      )
      res.json(report)
    } catch (err: any) {
      if (err?.code === '23505') {
        res.status(409).json({ error: '您已经举报过该内容' })
        return
      }
      throw err
    }
  } catch (err) {
    console.error('POST /api/reports error:', err)
    res.status(500).json({ error: '举报失败' })
  }
})
