import { Router } from 'express'
import { pool } from '../db/pool.js'

export const announcementsRouter = Router()

// Public: get active announcements (sorted by priority desc, then created_at desc)
announcementsRouter.get('/', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.id, a.title, a.content, a.priority,
              json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar) AS author,
              a.created_at AS "createdAt", a.updated_at AS "updatedAt"
       FROM announcements a JOIN users u ON a.author_id = u.id
       WHERE a.active = true
       ORDER BY a.priority DESC, a.created_at DESC
       LIMIT 10`
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/announcements error:', err)
    res.status(500).json({ error: '获取公告失败' })
  }
})
