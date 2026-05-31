import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'

export const likesRouter = Router()

likesRouter.get('/', authenticate, async (req, res) => {
  try {
    const { type, content_id } = req.query as Record<string, string>
    const params: unknown[] = [req.user!.userId]

    if (content_id) {
      const { rows } = await pool.query(
        'SELECT content_id AS id FROM likes WHERE user_id = $1 AND content_id = $2',
        [req.user!.userId, content_id]
      )
      res.json(rows)
      return
    }

    let typeFilter = ''
    if (type === 'knowledge') {
      typeFilter = "AND c.content_type = 'knowledge'"
    } else if (type === 'community') {
      typeFilter = "AND c.content_type IN ('community', 'collaboration')"
    }
    const { rows } = await pool.query(
      `SELECT l.content_id AS id, c.title, c.content_type AS "contentType",
              c.likes_count AS "likesCount", c.created_at AS "createdAt"
       FROM likes l JOIN contents c ON l.content_id = c.id
       WHERE l.user_id = $1 ${typeFilter}
       ORDER BY l.created_at DESC LIMIT 50`,
      params
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取点赞列表失败' })
  }
})

likesRouter.post('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rows: existing } = await pool.query(
      'SELECT id FROM likes WHERE user_id = $1 AND content_id = $2',
      [req.user!.userId, id]
    )

    if (existing.length > 0) {
      await pool.query('DELETE FROM likes WHERE user_id = $1 AND content_id = $2', [req.user!.userId, id])
    } else {
      await pool.query('INSERT INTO likes (user_id, content_id) VALUES ($1, $2)', [req.user!.userId, id])
    }

    await pool.query(
      'UPDATE contents SET likes_count = (SELECT COUNT(*) FROM likes WHERE content_id = $1) WHERE id = $1',
      [id]
    )
    res.json({ ok: true, liked: existing.length === 0 })
  } catch (err) {
    res.status(500).json({ error: '点赞失败' })
  }
})
