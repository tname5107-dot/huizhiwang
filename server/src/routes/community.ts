import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { autoReview } from '../services/autoReview.js'

export const communityRouter = Router()

const AUTHOR_SELECT = `json_build_object(
  'id', u.id, 'username', u.username, 'avatar', u.avatar,
  'bio', COALESCE(u.bio, '知识探索者'), 'selfIntro', u.self_intro,
  'goodAt', u.good_at, 'role', u.role
)`

const ITEM_SELECT = `
  c.id, c.content_type AS "contentType", c.title, c.summary, c.body AS "content",
  c.extra, c.tags, c.status, c.source,
  c.likes_count AS "likesCount", c.comments_count AS "commentsCount",
  c.bookmarks_count AS "bookmarksCount", c.views_count AS "viewsCount",
  c.hotness, c.featured,
  c.created_at AS "createdAt", c.updated_at AS "updatedAt",
  c.published_at AS "publishedAt"
`

function sortClause(sort: string): string {
  switch (sort) {
    case 'hotness': return 'ORDER BY c.hotness DESC'
    case 'oldest': return 'ORDER BY c.created_at ASC'
    default: return 'ORDER BY c.created_at DESC'
  }
}

function timeFilter(time: string): string {
  switch (time) {
    case 'today': return "AND c.created_at >= CURRENT_DATE"
    case 'week': return "AND c.created_at >= CURRENT_DATE - INTERVAL '7 days'"
    case 'month': return "AND c.created_at >= CURRENT_DATE - INTERVAL '30 days'"
    case '3months': return "AND c.created_at >= CURRENT_DATE - INTERVAL '90 days'"
    default: return ''
  }
}

const COLLAB_TYPES = "'find_teacher','find_student','find_classmate','find_partner'"

communityRouter.get('/', async (req, res) => {
  try {
    const { type, search, sort = 'newest', time = 'all' } = req.query as Record<string, string>
    const params: unknown[] = []

    let where = `AND c.content_type IN ('community', 'collaboration') AND c.status = 'published' AND c.extra->>'type' NOT IN (${COLLAB_TYPES})`

    if (type) {
      params.push(type)
      where += ` AND c.extra->>'type' = $${params.length}`
    }
    if (search) {
      params.push(`%${search}%`)
      where += ` AND (c.title ILIKE $${params.length} OR array_to_string(c.tags, ',') ILIKE $${params.length})`
    }

    const sql = `
      SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
      FROM contents c JOIN users u ON c.author_id = u.id
      WHERE 1=1 ${where} ${timeFilter(time)} ${sortClause(sort)}
      LIMIT 50
    `
    const { rows } = await pool.query(sql, params)
    res.json(rows)
  } catch (err) {
    console.error('GET /api/community error:', err)
    res.status(500).json({ error: '获取社区帖子失败' })
  }
})

communityRouter.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.id = $1`,
      [id]
    )
    if (rows.length === 0) { res.status(404).json({ error: '未找到' }); return }

    const item = rows[0]
    if (item.status === 'hidden') {
      const isAuthor = req.user?.userId === item.author?.id
      const isAdmin = req.user?.role === 'admin'
      if (!isAuthor && !isAdmin) { res.status(404).json({ error: '未找到' }); return }
    }

    pool.query('UPDATE contents SET views_count = views_count + 1 WHERE id = $1', [id]).catch(() => {})

    const { rows: answers } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.extra->>'parentId' = $1 AND c.extra->>'isAnswer' = 'true'
       ORDER BY c.created_at ASC`,
      [id]
    )

    res.json({ ...item, answers })
  } catch (err) {
    res.status(500).json({ error: '获取帖子详情失败' })
  }
})

communityRouter.post('/', authenticate, async (req, res) => {
  try {
    const { type, title, content, tags } = req.body
    if (!title?.trim()) { res.status(400).json({ error: '标题不能为空' }); return }

    const source = req.user!.role === 'admin' ? 'admin' : 'user'
    let status = 'published'

    if (source === 'user') {
      const result = autoReview(title, content || '')
      if (result.decision === 'reject') status = 'rejected'
      else if (result.decision === 'escalate') status = 'pending'

      const { rows: [item] } = await pool.query(
        `INSERT INTO contents (content_type, title, body, extra, tags, author_id, source, status, published_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        ['community', title, content || '', JSON.stringify({ type: type || 'knowledge' }),
         tags || [], req.user!.userId, source, status,
         status === 'published' ? new Date().toISOString() : null]
      )

      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_type, reason)
         VALUES ($1, $2, 'pending', $3, 'auto', $4)`,
        [item.id, status === 'pending' ? 'escalate' : status === 'rejected' ? 'auto_reject' : 'auto_approve', status, result.reason || '自动审核通过']
      )

      const { rows: [created] } = await pool.query(
        `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
         FROM contents c JOIN users u ON c.author_id = u.id WHERE c.id = $1`, [item.id]
      )
      res.json(created)
      return
    }

    const { rows: [item] } = await pool.query(
      `INSERT INTO contents (content_type, title, body, extra, tags, author_id, source, status, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      ['community', title, content || '', JSON.stringify({ type: type || 'knowledge' }),
       tags || [], req.user!.userId, source, status, new Date().toISOString()]
    )

    const { rows: [created] } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id WHERE c.id = $1`, [item.id]
    )
    res.json(created)
  } catch (err) {
    console.error('POST /api/community error:', err)
    res.status(500).json({ error: '创建帖子失败' })
  }
})

communityRouter.post('/:id/answer', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { content } = req.body
    if (!content?.trim()) { res.status(400).json({ error: '回答不能为空' }); return }

    const { rows: [answer] } = await pool.query(
      `INSERT INTO contents (content_type, title, body, extra, author_id, source, status, published_at)
       VALUES ('community', '回答', $1, $2, $3, 'user', 'published', now())
       RETURNING id`,
      [content, JSON.stringify({ isAnswer: 'true', parentId: id }), req.user!.userId]
    )

    await pool.query('UPDATE contents SET comments_count = comments_count + 1 WHERE id = $1', [id])

    const { rows: [created] } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id WHERE c.id = $1`, [answer.id]
    )

    // Notify post author
    pool.query(`SELECT author_id FROM contents WHERE id = $1 AND author_id != $2`, [id, req.user!.userId])
      .then(({ rows: [c] }) => {
        if (c) pool.query(`INSERT INTO notifications (user_id, type, from_user_id, message, link) VALUES ($1,'new_answer',$2,$3,$4)`, [c.author_id, req.user!.userId, '回答了你的帖子', `/community/${id}`]).catch(() => {})
      }).catch(() => {})

    res.json(created)
  } catch (err) {
    res.status(500).json({ error: '回答失败' })
  }
})

communityRouter.post('/:id/like', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rows: existing } = await pool.query(
      'SELECT id FROM likes WHERE user_id = $1 AND content_id = $2',
      [req.user!.userId, id]
    )
    if (existing.length > 0) {
      await pool.query('DELETE FROM likes WHERE user_id = $1 AND content_id = $2', [req.user!.userId, id])
    } else {
      await pool.query('INSERT INTO likes (user_id, content_id) VALUES ($1, $2)', [req.user!.userId, id])
    }
    await pool.query('UPDATE contents SET likes_count = (SELECT COUNT(*) FROM likes WHERE content_id = $1) WHERE id = $1', [id])
    if (existing.length === 0) {
      pool.query(`SELECT author_id FROM contents WHERE id = $1 AND author_id != $2`, [id, req.user!.userId])
        .then(({ rows: [c] }) => {
          if (c) pool.query(`INSERT INTO notifications (user_id, type, from_user_id, message, link) VALUES ($1,'new_like',$2,$3,$4)`, [c.author_id, req.user!.userId, '赞了你的帖子', `/community/${id}`]).catch(() => {})
        }).catch(() => {})
    }
    res.json({ ok: true, liked: existing.length === 0 })
  } catch (err) {
    res.status(500).json({ error: '点赞失败' })
  }
})

communityRouter.post('/:id/feature', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') { res.status(403).json({ error: '需要管理员权限' }); return }
    const { id } = req.params
    await pool.query('UPDATE contents SET featured = NOT featured WHERE id = $1', [id])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '操作失败' })
  }
})
