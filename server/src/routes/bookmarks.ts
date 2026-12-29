import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'
import { ATOMIC_BOOKMARK_TOGGLE } from '../utils/queryHelpers.js'

export const bookmarksRouter = Router()

bookmarksRouter.get('/', authenticate, async (req, res) => {
  try {
    const { type, content_id } = req.query as Record<string, string>
    const params: unknown[] = [req.user!.userId]

    if (content_id) {
      const { rows } = await pool.query(
        'SELECT content_id AS id FROM bookmarks WHERE user_id = $1 AND content_id = $2',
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
      `SELECT b.content_id AS id, c.title, c.content_type AS "contentType",
              c.likes_count AS "likesCount", c.comments_count AS "commentsCount",
              c.created_at AS "createdAt"
       FROM bookmarks b JOIN contents c ON b.content_id = c.id
       WHERE b.user_id = $1 ${typeFilter}
       ORDER BY b.created_at DESC LIMIT 50`,
      params
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取收藏列表失败' })
  }
})

bookmarksRouter.post('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(ATOMIC_BOOKMARK_TOGGLE, [req.user!.userId, id])
    const delta = rows[0]?.delta ?? 0
    res.json({ ok: true, bookmarked: delta === 1 })
  } catch (err) {
    res.status(500).json({ error: '收藏失败' })
  }
})

bookmarksRouter.delete('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    await pool.query('DELETE FROM bookmarks WHERE user_id = $1 AND content_id = $2', [req.user!.userId, id])
    await pool.query(
      'UPDATE contents SET bookmarks_count = (SELECT COUNT(*) FROM bookmarks WHERE content_id = $1) WHERE id = $1',
      [id]
    )
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '取消收藏失败' })
  }
})
