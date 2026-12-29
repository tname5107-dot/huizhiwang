import { Router } from 'express'
import { pool } from '../db/pool.js'
import { optionalAuth } from '../middleware/auth.js'
import { blockMuteFilter } from '../utils/blockFilter.js'

export const searchRouter = Router()

searchRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { q, type, page = '1', limit = '20' } = req.query as Record<string, string>
    if (!q?.trim()) { res.status(400).json({ error: '搜索关键词不能为空' }); return }

    const offset = (parseInt(page) - 1) * parseInt(limit)
    const query = q.trim()

    const params: unknown[] = [query, parseInt(limit), offset]
    let typeFilter = ''
    if (type && type !== 'all') {
      params.push(type)
      typeFilter = `AND c.content_type = $${params.length}`
    }

    // Block/mute filtering for authenticated users
    let blockFilter = ''
    if (req.user?.userId) {
      params.push(req.user.userId)
      blockFilter = ' ' + blockMuteFilter(params.length)
    }

    const { rows } = await pool.query(
      `SELECT c.id, c.content_type AS "contentType", c.title, c.summary, c.body AS "content",
              c.extra, c.tags, c.status,
              c.likes_count AS "likesCount", c.comments_count AS "commentsCount",
              c.bookmarks_count AS "bookmarksCount", c.views_count AS "viewsCount",
              c.hotness,
              c.created_at AS "createdAt",
              json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar) AS author,
              ts_rank(to_tsvector('simple', coalesce(c.title,'') || ' ' || coalesce(c.body,'') || ' ' || coalesce(c.extra->>'extractedText','')),
                      plainto_tsquery('simple', $1)) AS rank,
              similarity(c.title, $1) AS title_sim
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.status = 'published'
         ${typeFilter}${blockFilter}
         AND (
           to_tsvector('simple', coalesce(c.title,'') || ' ' || coalesce(c.body,'') || ' ' || coalesce(c.extra->>'extractedText',''))
           @@ plainto_tsquery('simple', $1)
           OR c.title ILIKE '%' || $1 || '%'
           OR c.body ILIKE '%' || $1 || '%'
           OR similarity(c.title, $1) > 0.15
         )
       ORDER BY rank DESC, c.hotness DESC NULLS LAST, c.created_at DESC
       LIMIT $2 OFFSET $3`,
      params
    )

    const countParams: unknown[] = [query]
    let countTypeFilter = ''
    if (type && type !== 'all') {
      countParams.push(type)
      countTypeFilter = `AND c.content_type = $2`
    }

    // Block/mute filter for count query
    let countBlockFilter = ''
    if (req.user?.userId) {
      countParams.push(req.user.userId)
      countBlockFilter = ' ' + blockMuteFilter(countParams.length)
    }

    const { rows: [{ count }] } = await pool.query(
      `SELECT COUNT(*) FROM contents c
       WHERE c.status = 'published'
         ${countTypeFilter}${countBlockFilter}
         AND (
           to_tsvector('simple', coalesce(c.title,'') || ' ' || coalesce(c.body,'') || ' ' || coalesce(c.extra->>'extractedText',''))
           @@ plainto_tsquery('simple', $1)
           OR c.title ILIKE '%' || $1 || '%'
           OR c.body ILIKE '%' || $1 || '%'
           OR similarity(c.title, $1) > 0.15
         )`,
      countParams
    )

    res.json({
      query,
      items: rows,
      total: Number(count),
      page: parseInt(page),
      limit: parseInt(limit),
    })
  } catch (err) {
    console.error('GET /api/search error:', err)
    res.status(500).json({ error: '搜索失败' })
  }
})

// Hotness: manually trigger update
searchRouter.post('/update-hotness', async (_req, res) => {
  try {
    await pool.query('SELECT update_hotness()')
    res.json({ ok: true })
  } catch (err) {
    console.error('Hotness update error:', err)
    res.status(500).json({ error: '热度更新失败' })
  }
})
