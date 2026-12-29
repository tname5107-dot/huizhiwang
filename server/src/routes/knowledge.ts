import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { categorize } from '../services/categorizer.js'
import { createContent, createComment } from '../services/contentService.js'
import { blockMuteFilter } from '../utils/blockFilter.js'
import { AUTHOR_SELECT, ITEM_SELECT_BASE, timeFilter, sortClause, ATOMIC_LIKE_TOGGLE, ATOMIC_BOOKMARK_TOGGLE, COMMENT_TREE_QUERY, COMMENT_VOTE_TOGGLE_SQL } from '../utils/queryHelpers.js'
import { buildCommentTree } from '../services/contentService.js'
import { notifyLike } from '../services/notificationService.js'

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

const ITEM_SELECT = `
  ${ITEM_SELECT_BASE},
  c.extra->>'educationLevel' AS "educationLevel",
  c.extra->>'subject' AS subject,
  c.extra->>'type' AS type,
  c.extra->>'fileName' AS "fileName",
  c.extra->>'fileUrl' AS "fileUrl",
  c.extra->>'fileType' AS "fileType",
  c.extra->>'fileSize' AS "fileSize",
  c.extra->>'extractedText' AS "extractedText",
  c.extra->>'purchaseLink' AS "purchaseLink"
`

knowledgeRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { level, subject, search, sort = 'newest', time = 'all', page = '1', limit = '12' } = req.query as Record<string, string>
    const params: unknown[] = ['knowledge']

    let where = "AND c.content_type = $1 AND (c.status = 'published'"

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR ((c.status = 'hidden' OR c.status = 'appealing') AND c.author_id = $${params.length})`
    }
    where += ')'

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

    // Block/mute filtering for authenticated users
    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ' ' + blockMuteFilter(params.length)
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
    if (item.status === 'deleted') { res.status(404).json({ error: '未找到' }); return }
    if (item.status === 'hidden' || item.status === 'appealing') {
      const isAuthor = req.user?.userId === item.author?.id
      const isAdmin = req.user?.role === 'admin'
      if (!isAuthor && !isAdmin) { res.status(404).json({ error: '未找到' }); return }

      // Fetch review logs so author/admin can see WHY content was hidden/appealing
      const { rows: logs } = await pool.query(
        `SELECT action, reason, operator_type AS "operatorType", created_at AS "createdAt"
         FROM review_logs WHERE content_id = $1 ORDER BY created_at DESC LIMIT 5`,
        [id]
      )
      item.reviewLogs = logs
    }

    pool.query('UPDATE contents SET views_count = views_count + 1 WHERE id = $1', [id]).catch(() => {})

    res.json(item)
  } catch (err) {
    res.status(500).json({ error: '获取知识详情失败' })
  }
})

knowledgeRouter.post('/', authenticate, async (req, res) => {
  try {
    const { title, summary, content, educationLevel, subject, tags, type, fileName, fileUrl, fileType, fileSize, extractedText, purchaseLink } = req.body
    if (!title?.trim()) { res.status(400).json({ error: '标题不能为空' }); return }

    const item = await createContent({
      contentType: 'knowledge',
      title,
      body: content || '',
      summary: summary || '',
      tags: tags || [],
      extra: {
        educationLevel,
        subject,
        type: type || 'article',
        fileName: fileName || '', fileUrl: fileUrl || '', fileType: fileType || '', fileSize: fileSize || 0,
        extractedText: extractedText || '',
        purchaseLink: purchaseLink || '',
      },
      authorId: req.user!.userId,
      source: req.user!.role === 'admin' ? 'admin' : 'user',
    })

    res.json(item)
  } catch (err) {
    console.error('POST /api/knowledge error:', err)
    res.status(500).json({ error: '创建知识失败' })
  }
})

knowledgeRouter.get('/:id/comments', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(COMMENT_TREE_QUERY, [id])

    const tree = buildCommentTree(rows)

    // If authenticated, fill user vote states
    if (req.user?.userId) {
      const commentIds = rows.map((r: { id: string }) => r.id)
      if (commentIds.length > 0) {
        const { rows: votes } = await pool.query(
          `SELECT comment_id AS "commentId", vote_type AS "voteType"
           FROM comment_votes WHERE user_id = $1 AND comment_id = ANY($2)`,
          [req.user.userId, commentIds]
        )
        const voteMap = new Map(votes.map((v: { commentId: string; voteType: string }) => [v.commentId, v.voteType]))
        const setVotes = (comments: Record<string, unknown>[]) => {
          for (const c of comments) {
            c.userVote = voteMap.get(c.id as string) || null
            const replies = c.replies as Record<string, unknown>[] | undefined
            if (replies?.length) setVotes(replies)
          }
        }
        setVotes(tree as Record<string, unknown>[])
      }
    }

    res.json(tree)
  } catch (err) {
    console.error('GET /api/knowledge/:id/comments error:', err)
    res.status(500).json({ error: '获取评论失败' })
  }
})

knowledgeRouter.post('/:id/comments', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { content, parentId } = req.body

    const comment = await createComment(id, content, req.user!.userId, 'knowledge', parentId || null)
    res.json(comment)
  } catch (err: any) {
    if (err.statusCode === 422) {
      res.status(422).json({ error: err.message })
      return
    }
    if (err.statusCode === 400 || err.statusCode === 404) {
      res.status(err.statusCode).json({ error: err.message })
      return
    }
    console.error('POST /api/knowledge/:id/comments error:', err)
    res.status(500).json({ error: '评论失败' })
  }
})

knowledgeRouter.post('/:id/comments/:commentId/vote', authenticate, async (req, res) => {
  try {
    const { commentId } = req.params
    const { vote } = req.body
    const userId = req.user!.userId

    if (!['up', 'down'].includes(vote)) {
      res.status(400).json({ error: 'vote must be "up" or "down"' })
      return
    }

    const { rows } = await pool.query(COMMENT_VOTE_TOGGLE_SQL, [userId, commentId, vote])
    const { previousVote, newVote, removed } = rows[0]

    // Adjust counters based on vote transition
    if (previousVote === 'up') await pool.query('UPDATE comments SET upvotes = GREATEST(upvotes - 1, 0) WHERE id = $1', [commentId])
    if (previousVote === 'down') await pool.query('UPDATE comments SET downvotes = GREATEST(downvotes - 1, 0) WHERE id = $1', [commentId])
    if (newVote === 'up') await pool.query('UPDATE comments SET upvotes = upvotes + 1 WHERE id = $1', [commentId])
    if (newVote === 'down') await pool.query('UPDATE comments SET downvotes = downvotes + 1 WHERE id = $1', [commentId])

    const { rows: [comment] } = await pool.query(
      'SELECT upvotes, downvotes FROM comments WHERE id = $1', [commentId]
    )

    res.json({
      ok: true,
      upvotes: comment.upvotes,
      downvotes: comment.downvotes,
      userVote: removed ? null : newVote,
    })
  } catch (err) {
    console.error('Comment vote error:', err)
    res.status(500).json({ error: '投票失败' })
  }
})

knowledgeRouter.post('/:id/like', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user!.userId

    const { rows } = await pool.query(ATOMIC_LIKE_TOGGLE, [userId, id])
    const delta = rows[0]?.delta ?? 0
    const liked = delta === 1

    if (liked) notifyLike(id, userId, `/zhizhiwu/${id}`)

    res.json({ ok: true, liked })
  } catch (err) {
    res.status(500).json({ error: '点赞失败' })
  }
})

knowledgeRouter.post('/:id/bookmark', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(ATOMIC_BOOKMARK_TOGGLE, [req.user!.userId, id])
    const delta = rows[0]?.delta ?? 0
    res.json({ ok: true, bookmarked: delta === 1 })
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
