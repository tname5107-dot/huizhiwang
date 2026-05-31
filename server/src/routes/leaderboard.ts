import { Router } from 'express'
import { pool } from '../db/pool.js'

export const leaderboardRouter = Router()

leaderboardRouter.get('/active', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.avatar, u.bio, COUNT(c.id)::int AS "postCount", MAX(c.created_at) AS "lastActiveAt"
       FROM users u LEFT JOIN contents c ON u.id = c.author_id AND c.status = 'published'
       GROUP BY u.id
       ORDER BY "postCount" DESC
       LIMIT 10`
    )
    const result = rows.map(r => ({
      user: {
        id: r.id, username: r.username, avatar: r.avatar, bio: r.bio || '',
        role: 'user',
      },
      postCount: Number(r.postCount),
      lastActiveAt: r.lastActiveAt || new Date().toISOString(),
    }))
    res.json(result)
  } catch (err) {
    res.status(500).json({ error: '获取排行榜失败' })
  }
})
