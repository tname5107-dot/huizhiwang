import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { autoReview } from '../services/autoReview.js'
import { categorize } from '../services/categorizer.js'

export const knowledgeRouter = Router()

// Smart categorization endpoint (public - no auth needed)
knowledgeRouter.post('/categorize', async (req, res) => {
  const { title, description } = req.body
  if (!title?.trim()) { res.status(400).json({ error: '标题不能为空' }); return }
  const result = categorize(title, description || '')
  res.json(result)
})

// Search within a knowledge item's extracted text
knowledgeRouter.get('/:id/search', async (req, res) => {
  try {
    const { id } = req.params
    const { q } = req.query as Record<string, string>
    if (!q?.trim()) { res.status(400).json({ error: '搜索关键词不能为空' }); return }

    const normalized = q.trim().toLowerCase()

    const { rows } = await pool.query(
      `SELECT id, title, body, extra->>'extractedText' AS "extractedText"
       FROM contents WHERE id = $1 AND content_type = 'knowledge'`,
      [id]
    )
    if (rows.length === 0) { res.status(404).json({ error: '未找到' }); return }

    const source = (rows[0].extractedText || rows[0].body || '').toLowerCase()
    const matches: Array<{ position: number; context: string }> = []
    let pos = 0

    while ((pos = source.indexOf(normalized, pos)) !== -1) {
      const start = Math.max(0, pos - 30)
      const end = Math.min(source.length, pos + normalized.length + 30)
      matches.push({
        position: pos,
        context: source.slice(start, end),
      })
      pos += normalized.length
      if (matches.length >= 100) break
    }

    res.json({
      query: q.trim(),
      matchCount: matches.length,
      matches: matches.slice(0, 50), // return first 50 for performance
    })
  } catch (err) {
    console.error('GET /api/knowledge/:id/search error:', err)
    res.status(500).json({ error: '搜索失败' })
  }
})

const AUTHOR_SELECT = `json_build_object(
  'id', u.id, 'username', u.username, 'avatar', u.avatar,
  'bio', COALESCE(u.bio, '知识探索者'), 'selfIntro', u.self_intro,
  'goodAt', u.good_at, 'role', u.role
)`

const ITEM_SELECT = `
  c.id, c.content_type AS "contentType", c.title, c.summary, c.body AS "content",
  c.extra,
  c.extra->>'educationLevel' AS "educationLevel",
  c.extra->>'subject' AS subject,
  c.extra->>'type' AS type,
  c.extra->>'fileName' AS "fileName",
  c.extra->>'fileUrl' AS "fileUrl",
  c.extra->>'fileType' AS "fileType",
  c.extra->>'fileSize' AS "fileSize",
  c.extra->>'extractedText' AS "extractedText",
  c.tags, c.status, c.source,
  c.likes_count AS "likesCount", c.comments_count AS "commentsCount",
  c.bookmarks_count AS "bookmarksCount", c.views_count AS "viewsCount",
  c.hotness, c.featured,
  c.created_at AS "createdAt", c.updated_at AS "updatedAt",
  c.published_at AS "publishedAt"
`

function timeFilter(time: string): string {
  switch (time) {
    case 'today': return "AND c.created_at >= CURRENT_DATE"
    case 'week': return "AND c.created_at >= CURRENT_DATE - INTERVAL '7 days'"
    case 'month': return "AND c.created_at >= CURRENT_DATE - INTERVAL '30 days'"
    case '3months': return "AND c.created_at >= CURRENT_DATE - INTERVAL '90 days'"
    default: return ''
  }
}

function sortClause(sort: string): string {
  switch (sort) {
    case 'hotness': return 'ORDER BY c.hotness DESC'
    case 'oldest': return 'ORDER BY c.created_at ASC'
    default: return 'ORDER BY c.created_at DESC'
  }
}

knowledgeRouter.get('/', async (req, res) => {
  try {
    const { level, subject, search, sort = 'newest', time = 'all', page = '1', limit = '12' } = req.query as Record<string, string>
    const params: unknown[] = ['knowledge', 'published']

    let where = "AND c.content_type = $1 AND c.status = $2"

    if (level) {
      params.push(level)
      where += ` AND c.extra->>'educationLevel' = $${params.length}`
    }
    if (subject) {
      params.push(subject)
      where += ` AND c.extra->>'subject' = $${params.length}`
    }
    if (search) {
      params.push(`%${search}%`)
      where += ` AND (c.title ILIKE $${params.length} OR array_to_string(c.tags, ',') ILIKE $${params.length})`
    }

    const offset = (parseInt(page) - 1) * parseInt(limit)
    const countParams = [...params]
    const dataParams = [...params, parseInt(limit), offset]

    const [{ rows: [{ count }] }, { rows }] = await Promise.all([
      pool.query(
        `SELECT COUNT(*) FROM contents c WHERE 1=1 ${where} ${timeFilter(time)}`,
        countParams
      ),
      pool.query(
        `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
         FROM contents c JOIN users u ON c.author_id = u.id
         WHERE 1=1 ${where} ${timeFilter(time)} ${sortClause(sort)}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        dataParams
      ),
    ])

    res.json({ items: rows, total: Number(count), page: parseInt(page), limit: parseInt(limit) })
  } catch (err) {
    console.error('GET /api/knowledge error:', err)
    res.status(500).json({ error: '获取知识列表失败' })
  }
})

knowledgeRouter.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.id = $1 AND c.content_type = 'knowledge'`,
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

    res.json(item)
  } catch (err) {
    res.status(500).json({ error: '获取知识详情失败' })
  }
})

knowledgeRouter.post('/', authenticate, async (req, res) => {
  try {
    const { title, summary, content, educationLevel, subject, tags, type, fileName, fileUrl, fileType, fileSize, extractedText } = req.body
    if (!title?.trim()) { res.status(400).json({ error: '标题不能为空' }); return }

    const source = req.user!.role === 'admin' ? 'admin' : 'user'
    let status = 'published'

    if (source === 'user') {
      const result = autoReview(title, content || '')
      if (result.decision === 'reject') status = 'rejected'
      else if (result.decision === 'escalate') status = 'pending'

      const { rows: [item] } = await pool.query(
        `INSERT INTO contents (content_type, title, summary, body, extra, tags, author_id, source, status, published_at)
         VALUES ('knowledge', $1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [title, summary, content || '', JSON.stringify({
          educationLevel, subject,
          type: type || 'article',
          fileName: fileName || '', fileUrl: fileUrl || '', fileType: fileType || '', fileSize: fileSize || 0,
          extractedText: extractedText || '',
        }),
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
      `INSERT INTO contents (content_type, title, summary, body, extra, tags, author_id, source, status, published_at)
       VALUES ('knowledge', $1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [title, summary, content || '', JSON.stringify({
        educationLevel, subject,
        type: type || 'article',
        fileName: fileName || '', fileUrl: fileUrl || '', fileType: fileType || '', fileSize: fileSize || 0,
        extractedText: extractedText || '',
      }),
       tags || [], req.user!.userId, source, status, new Date().toISOString()]
    )

    const { rows: [created] } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id WHERE c.id = $1`, [item.id]
    )
    res.json(created)
  } catch (err) {
    console.error('POST /api/knowledge error:', err)
    res.status(500).json({ error: '创建知识失败' })
  }
})

knowledgeRouter.get('/:id/comments', async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(
      `SELECT cm.id, cm.body AS content, cm.parent_id AS "parentId", cm.created_at AS "createdAt",
              json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar, 'bio', COALESCE(u.bio, ''),
                'selfIntro', u.self_intro, 'goodAt', u.good_at, 'role', u.role) AS author
       FROM comments cm JOIN users u ON cm.author_id = u.id
       WHERE cm.content_id = $1 AND cm.parent_id IS NULL
       ORDER BY cm.created_at ASC`,
      [id]
    )
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取评论失败' })
  }
})

knowledgeRouter.post('/:id/comments', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { content } = req.body
    if (!content?.trim()) { res.status(400).json({ error: '评论不能为空' }); return }

    const { rows: [comment] } = await pool.query(
      `INSERT INTO comments (content_id, author_id, body) VALUES ($1, $2, $3) RETURNING id, body AS content, parent_id AS "parentId", created_at AS "createdAt"`,
      [id, req.user!.userId, content]
    )

    await pool.query('UPDATE contents SET comments_count = comments_count + 1 WHERE id = $1', [id])

    // Notify content author
    pool.query(
      `SELECT author_id FROM contents WHERE id = $1 AND author_id != $2`,
      [id, req.user!.userId]
    ).then(({ rows: [c] }) => {
      if (c) {
        pool.query(
          `INSERT INTO notifications (user_id, type, from_user_id, message, link)
           VALUES ($1, 'new_comment', $2, $3, $4)`,
          [c.author_id, req.user!.userId, '评论了你的内容', `/zhizhiwu/${id}`]
        ).catch(() => {})
      }
    }).catch(() => {})

    const { rows: [user] } = await pool.query(
      'SELECT id, username, avatar, bio, self_intro, good_at, role FROM users WHERE id = $1',
      [req.user!.userId]
    )

    res.json({
      ...comment,
      author: {
        id: user.id, username: user.username, avatar: user.avatar,
        bio: user.bio || '', selfIntro: user.self_intro, goodAt: user.good_at || [], role: user.role,
      },
      replies: [],
    })
  } catch (err) {
    res.status(500).json({ error: '评论失败' })
  }
})

knowledgeRouter.post('/:id/like', authenticate, async (req, res) => {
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
    // Notify content author on new like
    if (existing.length === 0) {
      pool.query(
        `SELECT author_id FROM contents WHERE id = $1 AND author_id != $2`,
        [id, req.user!.userId]
      ).then(({ rows: [c] }) => {
        if (c) {
          pool.query(
            `INSERT INTO notifications (user_id, type, from_user_id, message, link)
             VALUES ($1, 'new_like', $2, $3, $4)`,
            [c.author_id, req.user!.userId, '赞了你的内容', `/zhizhiwu/${id}`]
          ).catch(() => {})
        }
      }).catch(() => {})
    }
    res.json({ ok: true, liked: existing.length === 0 })
  } catch (err) {
    res.status(500).json({ error: '点赞失败' })
  }
})

knowledgeRouter.post('/:id/bookmark', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rows: existing } = await pool.query(
      'SELECT id FROM bookmarks WHERE user_id = $1 AND content_id = $2',
      [req.user!.userId, id]
    )
    if (existing.length > 0) {
      await pool.query('DELETE FROM bookmarks WHERE user_id = $1 AND content_id = $2', [req.user!.userId, id])
    } else {
      await pool.query('INSERT INTO bookmarks (user_id, content_id) VALUES ($1, $2)', [req.user!.userId, id])
    }
    await pool.query('UPDATE contents SET bookmarks_count = (SELECT COUNT(*) FROM bookmarks WHERE content_id = $1) WHERE id = $1', [id])
    res.json({ ok: true, bookmarked: existing.length === 0 })
  } catch (err) {
    res.status(500).json({ error: '收藏失败' })
  }
})

knowledgeRouter.post('/:id/feature', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') { res.status(403).json({ error: '需要管理员权限' }); return }
    const { id } = req.params
    await pool.query('UPDATE contents SET featured = NOT featured WHERE id = $1', [id])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '操作失败' })
  }
})
