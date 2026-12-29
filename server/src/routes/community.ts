import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { createContent, createAnswer, createComment, buildCommentTree } from '../services/contentService.js'
import { blockMuteFilter } from '../utils/blockFilter.js'
import { AUTHOR_SELECT, ITEM_SELECT_BASE, timeFilter, sortClause, ATOMIC_LIKE_TOGGLE, COMMENT_TREE_QUERY, COMMENT_VOTE_TOGGLE_SQL } from '../utils/queryHelpers.js'
import { notifyLike } from '../services/notificationService.js'

export const communityRouter = Router()

const ITEM_SELECT = ITEM_SELECT_BASE

const COLLAB_TYPES = "'find_teacher','find_student','find_classmate','find_partner'"

communityRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { type, search, sort = 'newest', time = 'all' } = req.query as Record<string, string>
    const params: unknown[] = []

    let where = `AND c.content_type IN ('community', 'collaboration') AND c.extra->>'type' NOT IN (${COLLAB_TYPES}) AND (c.status = 'published'`

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR ((c.status = 'hidden' OR c.status = 'appealing') AND c.author_id = $${params.length})`
    }
    where += ')'

    if (type) {
      params.push(type)
      where += ` AND c.extra->>'type' = $${params.length}`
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
    if (item.status === 'deleted') { res.status(404).json({ error: '未找到' }); return }
    if (item.status === 'hidden' || item.status === 'appealing') {
      const isAuthor = req.user?.userId === item.author?.id
      const isAdmin = req.user?.role === 'admin'
      if (!isAuthor && !isAdmin) { res.status(404).json({ error: '未找到' }); return }

      const { rows: logs } = await pool.query(
        `SELECT action, reason, operator_type AS "operatorType", created_at AS "createdAt"
         FROM review_logs WHERE content_id = $1 ORDER BY created_at DESC LIMIT 5`,
        [id]
      )
      item.reviewLogs = logs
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
    const { type, title, content, tags, fileName, fileUrl, fileType, fileSize, extractedText } = req.body
    if (!title?.trim()) { res.status(400).json({ error: '标题不能为空' }); return }

    const item = await createContent({
      contentType: 'community',
      title,
      body: content || '',
      tags: tags || [],
      extra: {
        type: type || 'knowledge',
        fileName: fileName || undefined,
        fileUrl: fileUrl || undefined,
        fileType: fileType || undefined,
        fileSize: fileSize || undefined,
        extractedText: extractedText || undefined,
      },
      authorId: req.user!.userId,
      source: req.user!.role === 'admin' ? 'admin' : 'user',
    })

    res.json(item)
  } catch (err) {
    console.error('POST /api/community error:', err)
    res.status(500).json({ error: '创建帖子失败' })
  }
})

communityRouter.post('/:id/answer', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { content } = req.body

    const answer = await createAnswer(id, content, req.user!.userId)
    res.json(answer)
  } catch (err: any) {
    if (err.statusCode === 400) {
      res.status(400).json({ error: err.message })
      return
    }
    console.error('POST /api/community/:id/answer error:', err)
    res.status(500).json({ error: '回答失败' })
  }
})

communityRouter.post('/:id/like', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user!.userId

    const { rows } = await pool.query(ATOMIC_LIKE_TOGGLE, [userId, id])
    const delta = rows[0]?.delta ?? 0
    const liked = delta === 1

    if (liked) notifyLike(id, userId, `/community/${id}`)

    res.json({ ok: true, liked })
  } catch (err) {
    res.status(500).json({ error: '点赞失败' })
  }
})

// ── Comments ──
communityRouter.get('/:id/comments', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(COMMENT_TREE_QUERY, [id])

    const tree = buildCommentTree(rows)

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
    console.error('GET /api/community/:id/comments error:', err)
    res.status(500).json({ error: '获取评论失败' })
  }
})

communityRouter.post('/:id/comments', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { content, parentId } = req.body

    const comment = await createComment(id, content, req.user!.userId, 'community', parentId || null)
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
    console.error('POST /api/community/:id/comments error:', err)
    res.status(500).json({ error: '评论失败' })
  }
})

communityRouter.post('/:id/comments/:commentId/vote', authenticate, async (req, res) => {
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
