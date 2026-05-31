import { Router } from 'express'
import { pool } from '../db/pool.js'

export const trendingRouter = Router()

trendingRouter.get('/', async (_req, res) => {
  try {
    // Aggregate tag mentions from contents as trending topics
    const { rows } = await pool.query(
      `SELECT unnest(tags) AS topic, COUNT(*) AS "mentionCount"
       FROM contents
       WHERE status = 'published' AND cardinality(tags) > 0
       GROUP BY topic
       ORDER BY "mentionCount" DESC
       LIMIT 10`
    )

    const topics = rows.map((r, i) => ({
      topic: r.topic,
      mentionCount: Number(r.mentionCount),
      trending: i < 3 ? 'up' as const : 'stable' as const,
    }))

    res.json(topics)
  } catch (err) {
    res.status(500).json({ error: '获取趋势失败' })
  }
})
