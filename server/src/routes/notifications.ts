import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'

export const notificationsRouter = Router()

notificationsRouter.get('/unread-count', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND read = FALSE',
      [req.user!.userId]
    )
    res.json({ count: rows[0].count })
  } catch (err) {
    res.status(500).json({ error: '获取通知数量失败' })
  }
})

notificationsRouter.get('/', authenticate, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1)
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20))
    const offset = (page - 1) * limit

    const [{ rows: countRows }, { rows }] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total FROM notifications WHERE user_id = $1', [req.user!.userId]),
      pool.query(
        `SELECT n.id, n.type, n.message, n.read, n.link, n.created_at AS "createdAt",
                json_build_object('id', fu.id, 'username', fu.username, 'avatar', fu.avatar) AS "fromUser"
         FROM notifications n
         LEFT JOIN users fu ON n.from_user_id = fu.id
         WHERE n.user_id = $1
         ORDER BY n.created_at DESC
         LIMIT $2 OFFSET $3`,
        [req.user!.userId, limit, offset]
      ),
    ])

    const total = countRows[0].total
    res.json({
      items: rows,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    })
  } catch (err) {
    res.status(500).json({ error: '获取通知失败' })
  }
})

notificationsRouter.post('/:id/read', authenticate, async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET read = TRUE WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user!.userId,
    ])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '操作失败' })
  }
})

notificationsRouter.post('/read-all', authenticate, async (req, res) => {
  try {
    await pool.query('UPDATE notifications SET read = TRUE WHERE user_id = $1', [req.user!.userId])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '操作失败' })
  }
})

notificationsRouter.post('/', authenticate, async (req, res) => {
  try {
    const { type, message, link, userId } = req.body
    if (!type || !message || !userId) {
      res.status(400).json({ error: 'type, message, userId 为必填项' })
      return
    }
    const { rows: [notification] } = await pool.query(
      `INSERT INTO notifications (user_id, type, message, link)
       VALUES ($1, $2, $3, $4) RETURNING id, type, message, read, link, created_at AS "createdAt"`,
      [userId, type, message, link || null]
    )
    res.json(notification)
  } catch (err) {
    console.error('POST /api/notifications error:', err)
    res.status(500).json({ error: '创建通知失败' })
  }
})
