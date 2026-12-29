// Column routes — article generation pipeline, list, detail, review
import { Router } from 'express'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { pool } from '../db/pool.js'
import { runColumnPipeline, runColumnPipelineSmart } from '../services/column/pipeline.js'
import { AUTHOR_SELECT, ITEM_SELECT_BASE, timeFilter, sortClause, ATOMIC_LIKE_TOGGLE, ATOMIC_BOOKMARK_TOGGLE, COMMENT_TREE_QUERY, COMMENT_VOTE_TOGGLE_SQL } from '../utils/queryHelpers.js'
import { createComment, buildCommentTree } from '../services/contentService.js'
import { blockMuteFilter } from '../utils/blockFilter.js'

export const columnRouter = Router()

const ITEM_SELECT = `
  ${ITEM_SELECT_BASE},
  c.extra->>'source_question' AS "sourceQuestion",
  c.extra->>'hot_score' AS "hotScore",
  c.extra->'outline' AS "outline",
  c.extra->'citations' AS "citations",
  c.extra->>'ai_pipeline_version' AS "aiPipelineVersion"
`

// ── POST /api/column/generate — Trigger AI article generation (admin only) ──
columnRouter.post('/generate', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { question, adminNote } = req.body
    if (!question?.trim()) {
      res.status(400).json({ error: '问题不能为空' })
      return
    }

    // Respond immediately — pipeline runs async
    // Create a placeholder content record
    const { rows: [content] } = await pool.query(
      `INSERT INTO contents (content_type, title, body, extra, author_id, source, status)
       VALUES ($1, $2, $3, $4, $5, 'admin', 'pending')
       RETURNING id`,
      [
        'column',
        question.trim().slice(0, 200),
        '', // body filled after pipeline completes
        JSON.stringify({
          source_question: question.trim(),
          ai_pipeline_version: '1.0',
        }),
        req.user!.userId,
      ]
    )

    res.json({
      contentId: content.id,
      message: 'AI 生成已触发，完成后将自动更新文章内容',
    })

    // Run pipeline in background
    runColumnPipelineSmart({ question: question.trim(), adminNote })
      .then(async (result) => {
        await pool.query(
          `UPDATE contents
           SET title = $1, body = $2, extra = extra || $3::jsonb, updated_at = NOW()
           WHERE id = $4`,
          [
            result.title,
            result.content,
            JSON.stringify({
              outline: result.outline,
              source_question: question.trim(),
              ai_pipeline_version: '1.0',
            }),
            content.id,
          ]
        )
        console.log(`Column pipeline completed for content ${content.id}: "${result.title}"`)
      })
      .catch(async (err) => {
        console.error(`Column pipeline failed for content ${content.id}:`, err)
        await pool.query(
          `UPDATE contents
           SET body = $1, extra = extra || $2::jsonb, updated_at = NOW()
           WHERE id = $3`,
          [
            `生成失败：${err.message}`,
            JSON.stringify({ pipeline_error: err.message }),
            content.id,
          ]
        )
      })
  } catch (err) {
    console.error('POST /api/column/generate error:', err)
    res.status(500).json({ error: '触发生成失败' })
  }
})

// ── GET /api/column — List published column articles ──
columnRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { search, sort = 'newest', time = 'all', page = '1', limit = '12' } = req.query as Record<string, string>
    const params: unknown[] = ['column']

    let where = "AND c.content_type = $1 AND (c.status = 'published'"

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR ((c.status = 'hidden' OR c.status = 'appealing') AND c.author_id = $${params.length})`
    }
    where += ')'

    if (search) {
      params.push(`%${search}%`)
      where += ` AND (c.title ILIKE $${params.length} OR c.extra->>'source_question' ILIKE $${params.length})`
    }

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
    console.error('GET /api/column error:', err)
    res.status(500).json({ error: '获取专栏列表失败' })
  }
})

// ── GET /api/column/drafts — List drafts for admin review ──
columnRouter.get('/drafts', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { rows } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.content_type = 'column' AND c.status = 'pending'
       ORDER BY c.created_at DESC`
    )

    res.json(rows)
  } catch (err) {
    console.error('GET /api/column/drafts error:', err)
    res.status(500).json({ error: '获取草稿列表失败' })
  }
})

// ══════ V2 Endpoints: Collection + Distillation + Candidate Selection ══════

import { runAllCollectors } from '../services/column/collector/index.js'
import { runDistillation } from '../services/column/distiller.js'

// ── POST /api/column/collect — Trigger collection (admin only) ──
columnRouter.post('/collect', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    // Fire-and-forget: respond immediately, run collection in background
    res.json({ message: '采集任务已触发，正在后台运行' })

    runAllCollectors()
      .then(stats => console.log('[Column API] Manual collection complete:', JSON.stringify(stats)))
      .catch(err => console.error('[Column API] Manual collection failed:', err))
  } catch (err) {
    console.error('POST /api/column/collect error:', err)
    res.status(500).json({ error: '触发采集失败' })
  }
})

// ── POST /api/column/distill — Trigger distillation (admin only) ──
columnRouter.post('/distill', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    res.json({ message: '蒸馏任务已触发，正在后台运行' })

    runDistillation()
      .then(stats => console.log('[Column API] Manual distillation complete:', JSON.stringify(stats)))
      .catch(err => console.error('[Column API] Manual distillation failed:', err))
  } catch (err) {
    console.error('POST /api/column/distill error:', err)
    res.status(500).json({ error: '触发蒸馏失败' })
  }
})

// ── GET /api/column/candidates/list — List candidate questions for admin review ──
columnRouter.get('/candidates/list', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { status = 'pending', cluster, sort = 'score', page = '1', limit = '20' } = req.query as Record<string, string>
    const params: unknown[] = [status]
    let where = 'WHERE cq.status = $1'

    if (cluster) {
      params.push(cluster)
      where += ` AND cq.cluster_id = $${params.length}`
    }

    const orderBy = sort === 'newest' ? 'ORDER BY cq.created_at DESC' : 'ORDER BY cq.hot_score DESC'
    const offset = (parseInt(page) - 1) * parseInt(limit)

    const [{ rows: [{ count }] }, { rows }] = await Promise.all([
      pool.query(`SELECT COUNT(*) FROM candidate_questions cq ${where}`, params),
      pool.query(
        `SELECT cq.*, c.title AS "generatedTitle"
         FROM candidate_questions cq
         LEFT JOIN contents c ON cq.generated_content_id = c.id
         ${where} ${orderBy}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, parseInt(limit), offset]
      ),
    ])

    res.json({ items: rows, total: Number(count), page: parseInt(page), limit: parseInt(limit) })
  } catch (err) {
    console.error('GET /api/column/candidates/list error:', err)
    res.status(500).json({ error: '获取候选问题列表失败' })
  }
})

// ── GET /api/column/candidates/clusters — List all cluster labels (for filter dropdown) ──
columnRouter.get('/candidates/clusters', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { rows } = await pool.query(
      `SELECT cluster_id AS "clusterId", cluster_label AS "clusterLabel", COUNT(*)::int AS count
       FROM candidate_questions
       WHERE status = 'pending'
       GROUP BY cluster_id, cluster_label
       ORDER BY count DESC`
    )

    res.json(rows)
  } catch (err) {
    console.error('GET /api/column/candidates/clusters error:', err)
    res.status(500).json({ error: '获取聚类列表失败' })
  }
})

// ── POST /api/column/candidates/select — Admin selects candidate → trigger V1 pipeline ──
columnRouter.post('/candidates/select', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { candidateId } = req.body
    if (!candidateId) {
      res.status(400).json({ error: 'candidateId 不能为空' })
      return
    }

    // Get candidate question
    const { rows: [candidate] } = await pool.query(
      'SELECT * FROM candidate_questions WHERE id = $1',
      [candidateId]
    )
    if (!candidate) {
      res.status(404).json({ error: '候选问题不存在' })
      return
    }

    // Mark as generating
    await pool.query(
      "UPDATE candidate_questions SET status = 'generating', updated_at = NOW() WHERE id = $1",
      [candidateId]
    )

    // Create placeholder content record (same pattern as /generate)
    const { rows: [content] } = await pool.query(
      `INSERT INTO contents (content_type, title, body, extra, author_id, source, status)
       VALUES ($1, $2, $3, $4, $5, 'column', 'pending')
       RETURNING id`,
      [
        'column',
        candidate.question.slice(0, 200),
        '',
        JSON.stringify({
          source_question: candidate.question,
          ai_pipeline_version: '2.0',
          candidate_id: candidateId,
          cluster: candidate.cluster_label,
          hot_score: candidate.hot_score,
        }),
        req.user!.userId,
      ]
    )

    res.json({
      contentId: content.id,
      candidateId,
      message: '已选题，AI 生成流水线已触发',
    })

    // Fire-and-forget: run pipeline (workstation-first, fallback to local)
    const { runColumnPipelineSmart: runSmart } = await import('../services/column/pipeline.js')
    runSmart({ question: candidate.question })
      .then(async (result) => {
        await pool.query(
          `UPDATE contents SET title = $1, body = $2, extra = extra || $3::jsonb, updated_at = NOW() WHERE id = $4`,
          [result.title, result.content, JSON.stringify({ outline: result.outline }), content.id]
        )
        await pool.query(
          "UPDATE candidate_questions SET status = 'completed', generated_content_id = $1, updated_at = NOW() WHERE id = $2",
          [content.id, candidateId]
        )
        console.log(`[Column API] Candidate ${candidateId} → content ${content.id}: "${result.title}"`)
      })
      .catch(async (err) => {
        console.error(`[Column API] Candidate ${candidateId} pipeline failed:`, err)
        await pool.query(
          `UPDATE contents SET body = $1, extra = extra || $2::jsonb, updated_at = NOW() WHERE id = $3`,
          [`生成失败：${err.message}`, JSON.stringify({ pipeline_error: err.message }), content.id]
        )
        await pool.query(
          "UPDATE candidate_questions SET status = 'pending', updated_at = NOW() WHERE id = $1",
          [candidateId]
        )
      })
  } catch (err) {
    console.error('POST /api/column/candidates/select error:', err)
    res.status(500).json({ error: '选题生成失败' })
  }
})

// ── POST /api/column/candidates/:id/dismiss — Dismiss a candidate question ──
columnRouter.post('/candidates/:id/dismiss', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    await pool.query(
      "UPDATE candidate_questions SET status = 'dismissed', updated_at = NOW() WHERE id = $1",
      [req.params.id]
    )
    res.json({ ok: true, message: '已忽略' })
  } catch (err) {
    console.error('POST /api/column/candidates/:id/dismiss error:', err)
    res.status(500).json({ error: '操作失败' })
  }
})

// ── GET /api/column/:id — Get column article detail ──
columnRouter.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.id = $1 AND c.content_type = 'column'`,
      [id]
    )
    if (rows.length === 0) { res.status(404).json({ error: '未找到' }); return }

    const item = rows[0]
    if (item.status === 'deleted') { res.status(404).json({ error: '未找到' }); return }
    if (item.status === 'hidden' || item.status === 'pending' || item.status === 'appealing') {
      const isAuthor = req.user?.userId === item.author?.id
      const isAdmin = req.user?.role === 'admin'
      if (!isAuthor && !isAdmin) { res.status(404).json({ error: '未找到' }); return }

      // Fetch review logs so author/admin can see WHY content was hidden/pending/appealing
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
    console.error('GET /api/column/:id error:', err)
    res.status(500).json({ error: '获取专栏详情失败' })
  }
})

// ── POST /api/column/:id/review — Admin approve/reject draft ──
columnRouter.post('/:id/review', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { id } = req.params
    const { action, reason } = req.body // action: 'approve' | 'reject'

    if (!['approve', 'reject'].includes(action)) {
      res.status(400).json({ error: 'action 必须为 approve 或 reject' })
      return
    }

    const { rows: [content] } = await pool.query(
      "SELECT id, status FROM contents WHERE id = $1 AND content_type = 'column'",
      [id]
    )
    if (!content) { res.status(404).json({ error: '未找到该内容' }); return }

    if (action === 'approve') {
      await pool.query(
        "UPDATE contents SET status = 'published', published_at = NOW(), updated_at = NOW() WHERE id = $1",
        [id]
      )

      // Auto-index for RAG (fire-and-forget)
      import('../services/knowledgeSync/indexer.js').then(({ indexContent }) => {
        indexContent(id).catch(err => console.error('Column auto-index failed:', err))
      }).catch(() => {})

      res.json({ ok: true, status: 'published', message: '文章已发布' })
    } else {
      await pool.query(
        "UPDATE contents SET status = 'withdrawn', extra = extra || $2::jsonb, updated_at = NOW() WHERE id = $1",
        [id, JSON.stringify({ reject_reason: reason || '管理员驳回' })]
      )
      res.json({ ok: true, status: 'withdrawn', message: '已驳回' })
    }
  } catch (err) {
    console.error('POST /api/column/:id/review error:', err)
    res.status(500).json({ error: '审核操作失败' })
  }
})

// ── POST /api/column/:id/like — Toggle like ──
columnRouter.post('/:id/like', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(ATOMIC_LIKE_TOGGLE, [req.user!.userId, id])
    const delta = rows[0]?.delta ?? 0
    res.json({ ok: true, liked: delta === 1 })
  } catch (err) {
    console.error('POST /api/column/:id/like error:', err)
    res.status(500).json({ error: '点赞失败' })
  }
})

// ── POST /api/column/:id/bookmark — Toggle bookmark ──
columnRouter.post('/:id/bookmark', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(ATOMIC_BOOKMARK_TOGGLE, [req.user!.userId, id])
    const delta = rows[0]?.delta ?? 0
    res.json({ ok: true, bookmarked: delta === 1 })
  } catch (err) {
    console.error('POST /api/column/:id/bookmark error:', err)
    res.status(500).json({ error: '收藏失败' })
  }
})

// ── GET /api/column/:id/comments — Get comments ──
columnRouter.get('/:id/comments', optionalAuth, async (req, res) => {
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
    console.error('GET /api/column/:id/comments error:', err)
    res.status(500).json({ error: '获取评论失败' })
  }
})

// ── POST /api/column/:id/comments — Create comment ──
columnRouter.post('/:id/comments', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { content, parentId } = req.body
    const comment = await createComment(id, content, req.user!.userId, 'column', parentId || null)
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
    console.error('POST /api/column/:id/comments error:', err)
    res.status(500).json({ error: '评论失败' })
  }
})

// ── POST /api/column/:id/comments/:commentId/vote — Vote on comment ──
columnRouter.post('/:id/comments/:commentId/vote', authenticate, async (req, res) => {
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
