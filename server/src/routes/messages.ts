import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'
import { createNotification } from '../services/notificationService.js'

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

    // Conversations: last message per conversation partner, excluding blocked users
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
       WHERE (m.from_id = $1 OR m.to_id = $1)
         AND NOT EXISTS (SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = u.id) OR (blocker_id = u.id AND blocked_id = $1))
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

    // Check if blocked by recipient
    const { rows: [blocked] } = await pool.query(
      'SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [toId, req.user!.userId]
    )
    if (blocked) { res.status(403).json({ error: '对方已将你屏蔽' }); return }

    const { rows: [msg] } = await pool.query(
      `INSERT INTO messages (from_id, to_id, body, type) VALUES ($1, $2, $3, 'text')
       RETURNING id, from_id AS "fromId", to_id AS "toId", body AS content, type, created_at AS "createdAt"`,
      [req.user!.userId, toId, content]
    )

    createNotification({
      userId: toId,
      type: 'new_message',
      fromUserId: req.user!.userId,
      message: '给你发了一条私信',
      link: `/messages/${req.user!.userId}`,
    })

    res.json(msg)
  } catch (err) {
    res.status(500).json({ error: '发送失败' })
  }
})
