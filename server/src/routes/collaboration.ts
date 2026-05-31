import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { autoReview } from '../services/autoReview.js'

export const collaborationRouter = Router()

const AUTHOR_SELECT = `json_build_object(
  'id', u.id, 'username', u.username, 'avatar', u.avatar,
  'bio', COALESCE(u.bio, '知识探索者'), 'selfIntro', u.self_intro,
  'goodAt', u.good_at, 'role', u.role
)`

const ITEM_SELECT = `
  c.id, c.content_type AS "contentType", c.title, c.summary, c.body AS "content",
  c.extra, c.extra->>'type' AS type, c.tags, c.status, c.source,
  c.likes_count AS "likesCount", c.comments_count AS "commentsCount",
  c.bookmarks_count AS "bookmarksCount", c.views_count AS "viewsCount",
  c.hotness, c.featured,
  c.created_at AS "createdAt", c.updated_at AS "updatedAt",
  c.published_at AS "publishedAt"
`

// Create collaboration request
collaborationRouter.post('/', authenticate, async (req, res) => {
  try {
    const { type, title, content, tags } = req.body
    if (!title?.trim()) { res.status(400).json({ error: '标题不能为空' }); return }
    if (!type || !['find_teacher', 'find_student', 'find_classmate', 'find_partner'].includes(type)) {
      res.status(400).json({ error: '请选择协作类型' }); return
    }

    const source = req.user!.role === 'admin' ? 'admin' : 'user'
    let status = 'published'

    if (source === 'user') {
      const result = autoReview(title, content || '')
      if (result.decision === 'reject') status = 'rejected'
      else if (result.decision === 'escalate') status = 'pending'

      const { rows: [item] } = await pool.query(
        `INSERT INTO contents (content_type, title, body, extra, tags, author_id, source, status, published_at)
         VALUES ('collaboration', $1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [title, content || '', JSON.stringify({ type }), tags || [], req.user!.userId, source, status,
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
       VALUES ('collaboration', $1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [title, content || '', JSON.stringify({ type }), tags || [], req.user!.userId, source, status, new Date().toISOString()]
    )

    const { rows: [created] } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id WHERE c.id = $1`, [item.id]
    )
    res.json(created)
  } catch (err) {
    console.error('POST /api/collaboration error:', err)
    res.status(500).json({ error: '发布协作失败' })
  }
})

// Get collaboration list
collaborationRouter.get('/', async (req, res) => {
  try {
    const { type, search, sort = 'newest', time = 'all' } = req.query as Record<string, string>
    const params: unknown[] = []

    let where = "AND c.content_type = 'collaboration' AND c.status = 'published'"

    if (type && type !== 'all') {
      params.push(type)
      where += ` AND c.extra->>'type' = $${params.length}`
    }
    if (search) {
      params.push(`%${search}%`)
      where += ` AND (c.title ILIKE $${params.length} OR array_to_string(c.tags, ',') ILIKE $${params.length})`
    }

    let timeSql = ''
    switch (time) {
      case 'today': timeSql = "AND c.created_at >= CURRENT_DATE"; break
      case 'week': timeSql = "AND c.created_at >= CURRENT_DATE - INTERVAL '7 days'"; break
      case 'month': timeSql = "AND c.created_at >= CURRENT_DATE - INTERVAL '30 days'"; break
      case '3months': timeSql = "AND c.created_at >= CURRENT_DATE - INTERVAL '90 days'"; break
    }

    let orderBy = 'ORDER BY c.created_at DESC'
    if (sort === 'hotness') orderBy = 'ORDER BY c.hotness DESC'
    else if (sort === 'oldest') orderBy = 'ORDER BY c.created_at ASC'

    const sql = `
      SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
      FROM contents c JOIN users u ON c.author_id = u.id
      WHERE 1=1 ${where} ${timeSql} ${orderBy}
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
    if (item.status === 'hidden') {
      const isAuthor = req.user?.userId === item.author?.id
      const isAdmin = req.user?.role === 'admin'
      if (!isAuthor && !isAdmin) { res.status(404).json({ error: '未找到' }); return }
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
  const client = await pool.connect()
  try {
    const { id } = req.params
    const { message } = req.body
    const userId = req.user!.userId

    await client.query('BEGIN')

    const { rows: [content] } = await client.query(
      "SELECT id, author_id, status FROM contents WHERE id = $1 AND content_type = 'collaboration' FOR UPDATE",
      [id]
    )
    if (!content) { await client.query('ROLLBACK'); res.status(404).json({ error: '协作需求不存在' }); return }
    if (content.author_id === userId) { await client.query('ROLLBACK'); res.status(400).json({ error: '不能申请自己的需求' }); return }
    if (content.status !== 'published') { await client.query('ROLLBACK'); res.status(400).json({ error: '该需求已关闭' }); return }

    try {
      const { rows: [app] } = await client.query(
        `INSERT INTO collaboration_applications (request_id, applicant_id, message)
         VALUES ($1, $2, $3) RETURNING *`,
        [id, userId, message || '']
      )

      await client.query('COMMIT')

      // Notify publisher (fire-and-forget outside transaction)
      pool.query(`SELECT author_id FROM contents WHERE id = $1`, [id])
        .then(({ rows: [c] }) => {
          if (c) pool.query(
            `INSERT INTO notifications (user_id, type, from_user_id, message, link)
             VALUES ($1, 'new_application', $2, $3, $4)`,
            [c.author_id, userId, '有人申请了你的协作需求', `/collaboration/${id}`]
          ).catch(() => {})
        }).catch(() => {})

      res.json(app)
    } catch (err: any) {
      await client.query('ROLLBACK')
      if (err?.code === '23505') {
        res.status(409).json({ error: '您已申请过该需求' })
        return
      }
      throw err
    }
  } catch (err) {
    console.error('POST /api/collaboration/:id/apply error:', err)
    res.status(500).json({ error: '申请失败' })
  } finally {
    client.release()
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

      // Notify rejected applicant
      pool.query(
        `INSERT INTO notifications (user_id, type, from_user_id, message, link)
         VALUES ($1, 'application_rejected', $2, $3, $4)`,
        [app.applicant_id, req.user!.userId, '你的申请未被接受', `/collaboration/${app.request_id}`]
      ).catch(() => {})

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

      // Create notification for accepted applicant
      await pool.query(
        `INSERT INTO notifications (user_id, type, message, link)
         VALUES ($1, 'collaboration_accepted', $2, $3)`,
        [app.applicant_id, '您的申请已被接受', `/collaboration/${app.request_id}`]
      ).catch(() => {})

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

