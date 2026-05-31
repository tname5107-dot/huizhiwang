import { Router } from 'express'
import { pool } from '../../db/pool.js'

export const reviewAdminRouter = Router()

reviewAdminRouter.get('/queue', async (req, res) => {
  try {
    const { type, status, page = '1', limit = '20' } = req.query as Record<string, string>
    const offset = (parseInt(page) - 1) * parseInt(limit)
    const params: unknown[] = []

    let where = ''
    if (status === 'pending' || status === 'flagged') {
      params.push(status)
      where = `AND c.status = $${params.length}`
    } else {
      params.push('pending', 'flagged')
      where = 'AND c.status IN ($1, $2)'
    }
    if (type) {
      params.push(type)
      where += ` AND c.content_type = $${params.length}`
    }

    const { rows } = await pool.query(
      `SELECT c.id, c.content_type AS "contentType", c.title, c.summary, c.body AS "content",
              c.extra, c.tags, c.status, c.source, c.author_id AS "authorId",
              json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar) AS author,
              c.created_at AS "createdAt",
              (SELECT json_agg(json_build_object('action', rl.action, 'reason', rl.reason, 'operatorType', rl.operator_type, 'createdAt', rl.created_at) ORDER BY rl.created_at DESC)
               FROM review_logs rl WHERE rl.content_id = c.id) AS "reviewLogs"
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE 1=1 ${where}
       ORDER BY c.created_at ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, parseInt(limit), offset]
    )

    let countStatusFilter: string
    const countParams: unknown[] = []
    if (status === 'pending' || status === 'flagged') {
      countParams.push(status)
      countStatusFilter = `c.status = $${countParams.length}`
    } else {
      countStatusFilter = "c.status IN ('pending', 'flagged')"
    }
    const countTypeFilter = type ? `AND c.content_type = $${countParams.length + 1}` : ''
    if (type) countParams.push(type)

    const { rows: [{ count }] } = await pool.query(
      `SELECT COUNT(*) FROM contents c WHERE ${countStatusFilter} ${countTypeFilter}`,
      countParams
    )

    res.json({ items: rows, total: Number(count), page: parseInt(page), limit: parseInt(limit) })
  } catch (err) {
    console.error('GET /api/admin/review/queue error:', err)
    res.status(500).json({ error: '获取审核队列失败' })
  }
})

reviewAdminRouter.post('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { action, reason } = req.body as { action: string; reason?: string }

    if (!['approve', 'reject', 'restore', 'withdraw', 'hide', 'delete'].includes(action)) {
      res.status(400).json({ error: '无效的操作' })
      return
    }

    // Get current status for optimistic lock
    const { rows: [content] } = await pool.query('SELECT status FROM contents WHERE id = $1', [id])
    if (!content) { res.status(404).json({ error: '内容不存在' }); return }

    const fromStatus = content.status
    let toStatus: string

    switch (action) {
      case 'approve': toStatus = 'published'; break
      case 'reject': toStatus = 'rejected'; break
      case 'restore':
        if (!['withdrawn', 'appealing'].includes(fromStatus)) {
          res.status(400).json({ error: '只能恢复已撤回或申诉中的内容' })
          return
        }
        toStatus = 'published'
        break
      case 'withdraw': toStatus = 'withdrawn'; break
      case 'hide': toStatus = 'hidden'; break
      case 'delete': toStatus = 'deleted'; break
      default: res.status(400).json({ error: '无效操作' }); return
    }

    // Handle delete: physical removal with CASCADE
    if (action === 'delete') {
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
         VALUES ($1, 'manual_delete', $2, 'deleted', $3, 'manual', $4)`,
        [id, fromStatus, req.user!.userId, reason || '']
      )
      await pool.query('DELETE FROM contents WHERE id = $1', [id])
      res.json({ ok: true, status: 'deleted' })
      return
    }

    // Hide: check not already hidden
    if (action === 'hide' && fromStatus === 'hidden') {
      res.status(409).json({ error: '该内容已被隐藏' })
      return
    }

    // Optimistic lock
    const { rowCount } = await pool.query(
      `UPDATE contents SET status = $1, updated_at = now(),
        published_at = CASE WHEN $1::varchar = 'published' THEN now() ELSE published_at END,
        withdrawn_at = CASE WHEN $1::varchar = 'withdrawn' THEN now() ELSE withdrawn_at END
       WHERE id = $2::uuid AND status = $3`,
      [toStatus, id, fromStatus]
    )

    if (rowCount === 0) {
      res.status(409).json({ error: '该内容状态已被他人修改，请刷新后重试' })
      return
    }

    await pool.query(
      `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
       VALUES ($1, $2, $3, $4, $5, 'manual', $6)`,
      [id, `manual_${action}`, fromStatus, toStatus, req.user!.userId, reason || '']
    )

    res.json({ ok: true, status: toStatus })
  } catch (err) {
    console.error('POST /api/admin/review/:id error:', err)
    res.status(500).json({ error: '审核操作失败' })
  }
})

reviewAdminRouter.post('/batch', async (req, res) => {
  const client = await pool.connect()
  try {
    const { ids, action, reason } = req.body as { ids: string[]; action: string; reason?: string }
    if (!ids?.length || !['approve', 'reject', 'withdraw'].includes(action)) {
      res.status(400).json({ error: '参数无效' })
      return
    }
    if (ids.length > 100) {
      res.status(400).json({ error: '每次最多操作100条' })
      return
    }

    let toStatus: string
    switch (action) {
      case 'approve': toStatus = 'published'; break
      case 'reject': toStatus = 'rejected'; break
      case 'withdraw': toStatus = 'withdrawn'; break
      default: res.status(400).json({ error: '无效操作' }); return
    }

    await client.query('BEGIN')

    for (const id of ids) {
      const { rows: [content] } = await client.query('SELECT status FROM contents WHERE id = $1', [id])
      if (!content) continue

      const fromStatus = content.status
      await client.query(
        'UPDATE contents SET status = $1, updated_at = now() WHERE id = $2',
        [toStatus, id]
      )

      await client.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
         VALUES ($1, $2, $3, $4, $5, 'manual', $6)`,
        [id, `manual_${action}`, fromStatus, toStatus, req.user!.userId, reason || '']
      )
    }

    await client.query('COMMIT')
    res.json({ ok: true, count: ids.length })
  } catch (err) {
    await client.query('ROLLBACK')
    console.error('Batch review error:', err)
    res.status(500).json({ error: '批量操作失败' })
  } finally {
    client.release()
  }
})
