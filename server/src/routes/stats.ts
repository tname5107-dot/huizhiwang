import { Router } from 'express'
import { pool } from '../db/pool.js'

export const statsRouter = Router()

statsRouter.get('/', async (_req, res) => {
  try {
    const [users, knowledge, community, collaboration, news, interactions] = await Promise.all([
      pool.query("SELECT COUNT(*)::int AS count FROM users"),
      pool.query("SELECT COUNT(*)::int AS count FROM contents WHERE content_type = 'knowledge' AND status = 'published'"),
      pool.query("SELECT COUNT(*)::int AS count FROM contents WHERE content_type = 'community' AND status = 'published'"),
      pool.query("SELECT COUNT(*)::int AS count FROM contents WHERE content_type = 'collaboration' AND status = 'published'"),
      pool.query("SELECT COUNT(*)::int AS count FROM contents WHERE content_type = 'news' AND status = 'published'"),
      pool.query(`
        SELECT
          (SELECT COUNT(*)::int FROM likes) +
          (SELECT COUNT(*)::int FROM comments) +
          (SELECT COUNT(*)::int FROM bookmarks) AS count
      `),
    ])

    res.json({
      users: users.rows[0].count,
      knowledge: knowledge.rows[0].count,
      community: community.rows[0].count,
      collaboration: collaboration.rows[0].count,
      news: news.rows[0].count,
      totalContent: knowledge.rows[0].count + community.rows[0].count + collaboration.rows[0].count + news.rows[0].count,
      interactions: interactions.rows[0].count,
    })
  } catch (err) {
    console.error('Stats error:', err)
    res.status(500).json({ error: '获取统计数据失败' })
  }
})
