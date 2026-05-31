import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'

export const messagesRouter = Router()

messagesRouter.get('/', authenticate, async (req, res) => {
  try {
    const { with: withUserId } = req.query
    const userId = req.user!.userId

    if (withUserId && typeof withUserId === 'string') {
      const { rows } = await pool.query(
        `SELECT m.id, m.from_id AS "fromId", m.to_id AS "toId", m.body AS content, m.type, m.created_at AS "createdAt"
         FROM messages m
         WHERE (m.from_id = $1 AND m.to_id = $2) OR (m.from_id = $2 AND m.to_id = $1)
         ORDER BY m.created_at ASC`,
        [userId, withUserId]
      )
      res.json(rows)
      return
    }

    // Conversations: last message per conversation partner
    const { rows } = await pool.query(
      `SELECT DISTINCT ON (CASE WHEN m.from_id = $1 THEN m.to_id ELSE m.from_id END)
              CASE WHEN m.from_id = $1 THEN m.to_id ELSE m.from_id END AS "userId",
              json_build_object(
                'id', u.id, 'username', u.username, 'avatar', u.avatar,
                'bio', COALESCE(u.bio, ''), 'role', u.role
              ) AS "user",
              json_build_object(
                'content', m.body, 'createdAt', m.created_at
              ) AS "lastMessage"
       FROM messages m
       JOIN users u ON u.id = CASE WHEN m.from_id = $1 THEN m.to_id ELSE m.from_id END
       WHERE m.from_id = $1 OR m.to_id = $1
       ORDER BY CASE WHEN m.from_id = $1 THEN m.to_id ELSE m.from_id END, m.created_at DESC`,
      [userId]
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取消息失败' })
  }
})

messagesRouter.post('/', authenticate, async (req, res) => {
  try {
    const { toId, content } = req.body
    if (!toId || !content?.trim()) { res.status(400).json({ error: '参数不完整' }); return }

    const { rows: [msg] } = await pool.query(
      `INSERT INTO messages (from_id, to_id, body, type) VALUES ($1, $2, $3, 'text')
       RETURNING id, from_id AS "fromId", to_id AS "toId", body AS content, type, created_at AS "createdAt"`,
      [req.user!.userId, toId, content]
    )

    // Notify recipient
    pool.query(
      `INSERT INTO notifications (user_id, type, from_user_id, message, link)
       VALUES ($1, 'new_message', $2, $3, $4)`,
      [toId, req.user!.userId, '给你发了一条私信', `/messages/${req.user!.userId}`]
    ).catch(() => {})

    res.json(msg)
  } catch (err) {
    res.status(500).json({ error: '发送失败' })
  }
})
