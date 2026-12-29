import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { createContent, createApplication } from '../services/contentService.js'
import { AUTHOR_SELECT, ITEM_SELECT_BASE, timeFilter, sortClause } from '../utils/queryHelpers.js'
import { createNotification } from '../services/notificationService.js'

export const collaborationRouter = Router()

const ITEM_SELECT = `
  ${ITEM_SELECT_BASE},
  c.extra->>'type' AS type
`

// Create collaboration request
collaborationRouter.post('/', authenticate, async (req, res) => {
  try {
    const { type, title, content, tags, fileName, fileUrl, fileType, fileSize, extractedText } = req.body
    if (!title?.trim()) { res.status(400).json({ error: '标题不能为空' }); return }
    if (!type || !['find_teacher', 'find_student', 'find_classmate', 'find_partner'].includes(type)) {
      res.status(400).json({ error: '请选择协作类型' }); return
    }

    const item = await createContent({
      contentType: 'collaboration',
      title,
      body: content || '',
      tags: tags || [],
      extra: {
        type,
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
    console.error('POST /api/collaboration error:', err)
    res.status(500).json({ error: '发布协作失败' })
  }
})

// Get collaboration list
collaborationRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { type, search, sort = 'newest', time = 'all' } = req.query as Record<string, string>
    const params: unknown[] = []

    let where = "AND c.content_type = 'collaboration' AND (c.status = 'published'"

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR ((c.status = 'hidden' OR c.status = 'appealing') AND c.author_id = $${params.length})`
    }
    where += ')'

    if (type && type !== 'all') {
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
    console.error('GET /api/collaboration error:', err)
    res.status(500).json({ error: '获取协作列表失败' })
  }
})

// Get my collaborations (published + claimed)
collaborationRouter.get('/my', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.content_type = 'collaboration'
         AND (c.author_id = $1 OR c.extra->>'claimedBy' = $1)
       ORDER BY c.updated_at DESC
       LIMIT 50`,
      [req.user!.userId]
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/collaboration/my error:', err)
    res.status(500).json({ error: '获取我的协作失败' })
  }
})

// Get reputation leaderboard (before /:id to avoid route conflict)
collaborationRouter.get('/reputation/list', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar, 'bio', COALESCE(u.bio, '')) AS user,
              ROUND(AVG(cr.rating)::numeric, 1) AS rating,
              COUNT(*)::int AS "reviewCount"
       FROM collaboration_reviews cr JOIN users u ON cr.reviewee_id = u.id
       GROUP BY u.id
       ORDER BY AVG(cr.rating) DESC, COUNT(*) DESC
       LIMIT 20`
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/collaboration/reputation/list error:', err)
    res.status(500).json({ error: '获取排行榜失败' })
  }
})

// Get reviews for a user (before /:id to avoid route conflict)
collaborationRouter.get('/reviews/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params
    const { rows } = await pool.query(
      `SELECT cr.rating, cr.review, cr.created_at AS "createdAt",
              json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar) AS reviewer,
              c.title AS "collaborationTitle"
       FROM collaboration_reviews cr
       JOIN users u ON cr.reviewer_id = u.id
       JOIN contents c ON cr.collaboration_id = c.id
       WHERE cr.reviewee_id = $1
       ORDER BY cr.created_at DESC
       LIMIT 30`,
      [userId]
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/collaboration/reviews/user/:userId error:', err)
    res.status(500).json({ error: '获取评价失败' })
  }
})

// Get collaboration detail with applications
collaborationRouter.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.id = $1 AND c.content_type = 'collaboration'`,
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

    const { rows: applications } = await pool.query(
      `SELECT ca.id, ca.status, ca.message, ca.created_at AS "createdAt",
              json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar, 'bio', COALESCE(u.bio, '')) AS applicant
       FROM collaboration_applications ca JOIN users u ON ca.applicant_id = u.id
       WHERE ca.request_id = $1
       ORDER BY ca.created_at ASC`,
      [id]
    )

    const { rows: reviews } = await pool.query(
      `SELECT cr.rating, cr.review, cr.created_at AS "createdAt",
              json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar) AS reviewer
       FROM collaboration_reviews cr JOIN users u ON cr.reviewer_id = u.id
       WHERE cr.collaboration_id = $1
       ORDER BY cr.created_at DESC`,
      [id]
    )

    res.json({ ...item, applications, reviews })
  } catch (err) {
    console.error('GET /api/collaboration/:id error:', err)
    res.status(500).json({ error: '获取协作详情失败' })
  }
})

// Apply for a collaboration
collaborationRouter.post('/:id/apply', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { message } = req.body

    const app = await createApplication(id, message || '', req.user!.userId)
    res.json(app)
  } catch (err: any) {
    if (err.statusCode === 404) {
      res.status(404).json({ error: err.message })
      return
    }
    if (err.statusCode === 400) {
      res.status(400).json({ error: err.message })
      return
    }
    if (err.statusCode === 422) {
      res.status(422).json({ error: err.message })
      return
    }
    if (err.statusCode === 409) {
      res.status(409).json({ error: err.message })
      return
    }
    console.error('POST /api/collaboration/:id/apply error:', err)
    res.status(500).json({ error: '申请失败' })
  }
})

// Get applications for a collaboration (publisher only)
collaborationRouter.get('/:id/applications', authenticate, async (req, res) => {
  try {
    const { id } = req.params

    const { rows: [content] } = await pool.query(
      'SELECT author_id FROM contents WHERE id = $1 AND content_type = $2',
      [id, 'collaboration']
    )
    if (!content) { res.status(404).json({ error: '协作需求不存在' }); return }
    if (content.author_id !== req.user!.userId) {
      res.status(403).json({ error: '仅发布者可查看申请列表' }); return
    }

    const { rows } = await pool.query(
      `SELECT ca.id, ca.status, ca.message, ca.created_at AS "createdAt",
              json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar, 'bio', COALESCE(u.bio, '')) AS applicant
       FROM collaboration_applications ca JOIN users u ON ca.applicant_id = u.id
       WHERE ca.request_id = $1
       ORDER BY ca.created_at ASC`,
      [id]
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/collaboration/:id/applications error:', err)
    res.status(500).json({ error: '获取申请列表失败' })
  }
})

// Accept or reject an application (publisher only, queue-based)
collaborationRouter.put('/applications/:id', authenticate, async (req, res) => {
  const client = await pool.connect()
  try {
    const { id } = req.params
    const { action } = req.body as { action: 'accept' | 'reject' }

    if (!['accept', 'reject'].includes(action)) {
      res.status(400).json({ error: '无效操作' }); return
    }

    const { rows: [app] } = await pool.query(
      `SELECT ca.*, c.author_id, c.status AS content_status
       FROM collaboration_applications ca JOIN contents c ON ca.request_id = c.id
       WHERE ca.id = $1`,
      [id]
    )
    if (!app) { res.status(404).json({ error: '申请不存在' }); return }
    if (app.author_id !== req.user!.userId) {
      res.status(403).json({ error: '仅发布者可审核申请' }); return
    }
    if (app.status !== 'pending') {
      res.status(409).json({ error: '该申请已被处理' }); return
    }

    if (action === 'reject') {
      await client.query(
        `UPDATE collaboration_applications SET status = 'rejected', updated_at = now() WHERE id = $1 AND status = 'pending'`,
        [id]
      )

      createNotification({
        userId: app.applicant_id,
        type: 'application_rejected',
        fromUserId: req.user!.userId,
        message: '你的申请未被接受',
        link: `/collaboration/${app.request_id}`,
      })

      res.json({ ok: true, action: 'rejected' })
      return
    }

    // Accept: the first accepted wins
    if (action === 'accept') {
      if (app.content_status !== 'published') {
        // Content already claimed — reject this applicant
        await client.query(
          `UPDATE collaboration_applications SET status = 'rejected', updated_at = now() WHERE id = $1`,
          [id]
        )
        res.status(409).json({ error: '该需求已被他人承接' })
        return
      }

      await client.query('BEGIN')

      // Accept this application
      await client.query(
        `UPDATE collaboration_applications SET status = 'accepted', updated_at = now() WHERE id = $1`,
        [id]
      )

      // Reject all other pending applications
      await client.query(
        `UPDATE collaboration_applications SET status = 'rejected', updated_at = now()
         WHERE request_id = $1 AND id != $2 AND status = 'pending'`,
        [app.request_id, id]
      )

      // Mark content as claimed, store claimant
      const { rows: [updated] } = await client.query(
        `UPDATE contents SET status = 'claimed', updated_at = now(),
          extra = extra || $2::jsonb
         WHERE id = $1 AND status = 'published'
         RETURNING id`,
        [app.request_id, JSON.stringify({ claimedBy: app.applicant_id })]
      )

      if (!updated) {
        await client.query('ROLLBACK')
        res.status(409).json({ error: '该需求已被他人承接' })
        return
      }

      await client.query('COMMIT')

      createNotification({
        userId: app.applicant_id,
        type: 'collaboration_accepted',
        message: '您的申请已被接受',
        link: `/collaboration/${app.request_id}`,
      })

      res.json({ ok: true, action: 'accepted' })
    }
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('PUT /api/collaboration/applications/:id error:', err)
    res.status(500).json({ error: '审核申请失败' })
  } finally {
    client.release()
  }
})

// Cancel own application
collaborationRouter.post('/applications/:id/cancel', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rowCount } = await pool.query(
      `UPDATE collaboration_applications SET status = 'cancelled', updated_at = now()
       WHERE id = $1 AND applicant_id = $2 AND status = 'pending'`,
      [id, req.user!.userId]
    )
    if (rowCount === 0) {
      res.status(404).json({ error: '申请不存在或无法取消' }); return
    }
    res.json({ ok: true })
  } catch (err) {
    console.error('POST /api/collaboration/applications/:id/cancel error:', err)
    res.status(500).json({ error: '取消申请失败' })
  }
})

// Mark collaboration as completed (either party)
collaborationRouter.post('/:id/complete', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user!.userId

    const { rows: [content] } = await pool.query(
      `SELECT id, author_id, extra, status FROM contents
       WHERE id = $1 AND content_type = 'collaboration'`,
      [id]
    )
    if (!content) { res.status(404).json({ error: '协作需求不存在' }); return }
    if (content.status !== 'claimed') { res.status(400).json({ error: '仅已承接的协作可标记完成' }); return }

    const claimedBy = content.extra?.claimedBy
    if (content.author_id !== userId && claimedBy !== userId) {
      res.status(403).json({ error: '仅协作参与方可操作' }); return
    }

    await pool.query(
      `UPDATE contents SET status = 'completed', updated_at = now() WHERE id = $1`,
      [id]
    )
    res.json({ ok: true, status: 'completed' })
  } catch (err) {
    console.error('POST /api/collaboration/:id/complete error:', err)
    res.status(500).json({ error: '操作失败' })
  }
})

// Release a claimed collaboration back to published (claimant gives up)
collaborationRouter.post('/:id/release', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user!.userId

    const { rows: [content] } = await pool.query(
      `SELECT id, extra, status FROM contents
       WHERE id = $1 AND content_type = 'collaboration'`,
      [id]
    )
    if (!content) { res.status(404).json({ error: '协作需求不存在' }); return }
    if (content.status !== 'claimed') { res.status(400).json({ error: '仅已承接的协作可释放' }); return }
    if (content.extra?.claimedBy !== userId) {
      res.status(403).json({ error: '仅承接人可释放' }); return
    }

    const newExtra = { ...content.extra }
    delete newExtra.claimedBy

    await pool.query(
      `UPDATE contents SET status = 'published', extra = $2::jsonb, updated_at = now()
       WHERE id = $1`,
      [id, JSON.stringify(newExtra)]
    )

    res.json({ ok: true, status: 'published' })
  } catch (err) {
    console.error('POST /api/collaboration/:id/release error:', err)
    res.status(500).json({ error: '操作失败' })
  }
})

// Submit review after completion
collaborationRouter.post('/:id/review', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rating, review: reviewText } = req.body
    const userId = req.user!.userId

    if (!rating || rating < 1 || rating > 5) { res.status(400).json({ error: '评分需在1-5之间' }); return }

    const { rows: [content] } = await pool.query(
      `SELECT id, author_id, extra FROM contents
       WHERE id = $1 AND content_type = 'collaboration' AND status = 'completed'`,
      [id]
    )
    if (!content) { res.status(400).json({ error: '仅已完成的协作可评价' }); return }

    const claimedBy = content.extra?.claimedBy
    if (content.author_id !== userId && claimedBy !== userId) {
      res.status(403).json({ error: '仅协作参与方可评价' }); return
    }

    const revieweeId = userId === content.author_id ? claimedBy : content.author_id
    if (!revieweeId) { res.status(400).json({ error: '无法确定被评价方' }); return }

    try {
      const { rows: [r] } = await pool.query(
        `INSERT INTO collaboration_reviews (collaboration_id, reviewer_id, reviewee_id, rating, review)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [id, userId, revieweeId, rating, reviewText || '']
      )
      res.json(r)
    } catch (err: any) {
      if (err?.code === '23505') {
        res.status(409).json({ error: '您已评价过该协作' }); return
      }
      throw err
    }
  } catch (err) {
    console.error('POST /api/collaboration/:id/review error:', err)
    res.status(500).json({ error: '评价失败' })
  }
})

