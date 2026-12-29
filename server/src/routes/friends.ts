import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'
import { createNotification } from '../services/notificationService.js'

export const friendsRouter = Router()

friendsRouter.get('/', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT f.id, f.from_id AS "fromId", f.to_id AS "toId", f.status,
              f.created_at AS "createdAt",
              u.id AS "friendUserId", u.username, u.avatar, u.bio
       FROM friends f JOIN users u ON (CASE WHEN f.from_id = $1 THEN f.to_id ELSE f.from_id END) = u.id
       WHERE (f.from_id = $1 OR f.to_id = $1) AND f.status = 'accepted'`,
      [req.user!.userId]
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取好友列表失败' })
  }
})

friendsRouter.get('/requests', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT f.id, f.from_id AS "fromId", f.to_id AS "toId", f.status, f.created_at AS "createdAt",
              u.username AS "fromUsername", u.avatar AS "fromAvatar"
       FROM friends f JOIN users u ON f.from_id = u.id
       WHERE f.to_id = $1 AND f.status = 'pending'
       ORDER BY f.created_at DESC`,
      [req.user!.userId]
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取好友请求失败' })
  }
})

friendsRouter.post('/request', authenticate, async (req, res) => {
  try {
    const { toId } = req.body
    if (!toId) { res.status(400).json({ error: '缺少参数' }); return }

    // Check if blocked by target
    const { rows: [blocked] } = await pool.query(
      'SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [toId, req.user!.userId]
    )
    if (blocked) { res.status(403).json({ error: '无法添加好友' }); return }

    await pool.query(
      'INSERT INTO friends (from_id, to_id) VALUES ($1, $2) ON CONFLICT (from_id, to_id) DO NOTHING',
      [req.user!.userId, toId]
    )

    const { rows: [fromUser] } = await pool.query('SELECT username FROM users WHERE id = $1', [req.user!.userId])

    createNotification({
      userId: toId,
      type: 'friend_request',
      fromUserId: req.user!.userId,
      message: `${fromUser.username} 请求添加你为好友`,
      link: '/profile',
    })

    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '发送好友请求失败' })
  }
})

friendsRouter.post('/request/:id/accept', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    await pool.query("UPDATE friends SET status = 'accepted' WHERE id = $1 AND to_id = $2", [id, req.user!.userId])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '操作失败' })
  }
})

friendsRouter.post('/request/:id/reject', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    await pool.query("UPDATE friends SET status = 'rejected' WHERE id = $1 AND to_id = $2", [id, req.user!.userId])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '操作失败' })
  }
})

friendsRouter.delete('/:friendUserId', authenticate, async (req, res) => {
  try {
    const { friendUserId } = req.params
    const userId = req.user!.userId
    await pool.query(
      "DELETE FROM friends WHERE (from_id = $1 AND to_id = $2 OR from_id = $2 AND to_id = $1) AND status = 'accepted'",
      [userId, friendUserId]
    )
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '删除好友失败' })
  }
})
