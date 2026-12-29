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

// Atomic toggle: DELETE → INSERT → update count, all in one CTE (no race condition)
likesRouter.post('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user!.userId

    const { rows } = await pool.query(
      `WITH removed AS (
         DELETE FROM likes WHERE user_id = $1 AND content_id = $2
         RETURNING 1 AS n
       ),
       inserted AS (
         INSERT INTO likes (user_id, content_id)
         SELECT $1, $2 WHERE NOT EXISTS (SELECT 1 FROM removed)
         ON CONFLICT (user_id, content_id) DO NOTHING
         RETURNING 1 AS n
       ),
       delta AS (
         SELECT CASE
           WHEN EXISTS (SELECT 1 FROM removed) THEN -1
           WHEN EXISTS (SELECT 1 FROM inserted) THEN 1
           ELSE 0
         END AS d
       )
       UPDATE contents SET likes_count = GREATEST(likes_count + (SELECT d FROM delta), 0)
       WHERE id = $2 AND (SELECT d FROM delta) != 0
       RETURNING (SELECT d FROM delta) AS delta`,
      [userId, id]
    )

    const delta = rows[0]?.delta ?? 0
    res.json({ ok: true, liked: delta === 1 })
  } catch (err) {
    console.error('Like toggle error:', err)
    res.status(500).json({ error: '点赞失败' })
  }
})
