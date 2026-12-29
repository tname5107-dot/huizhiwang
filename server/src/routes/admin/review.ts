import { Router } from 'express'
import { pool } from '../../db/pool.js'
import { createNotification } from '../../services/notificationService.js'

export const reviewAdminRouter = Router()

// ── Reports ──
reviewAdminRouter.post('/reports/batch', async (req, res) => {
  const client = await pool.connect()
  try {
    const { ids, action } = req.body as { ids: string[]; action: string }
    if (!ids?.length || !['hide', 'delete', 'dismiss'].includes(action)) {
      res.status(400).json({ error: '参数无效' })
      return
    }
    if (ids.length > 100) {
      res.status(400).json({ error: '每次最多操作100条' })
      return
    }

    await client.query('BEGIN')

    let successCount = 0
    for (const id of ids) {
      const { rows: [report] } = await client.query(
        'SELECT r.id, r.content_id, r.status, c.status AS content_status FROM reports r JOIN contents c ON r.content_id = c.id WHERE r.id = $1',
        [id]
      )
      if (!report || report.status !== 'pending') continue

      if (action === 'dismiss') {
        await client.query(
          "UPDATE reports SET status = 'manual_cleared', reviewed_by = $1, reviewed_at = now() WHERE id = $2",
          [req.user!.userId, id]
        )
        await client.query(
          `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
           VALUES ($1, 'report_dismiss', $2, $2, $3, 'manual', '举报已忽略（批量）')`,
          [report.content_id, report.content_status, req.user!.userId]
        )
        successCount++
      } else if (action === 'hide') {
        if (report.content_status === 'hidden') continue
        await client.query(
          "UPDATE contents SET status = 'hidden', updated_at = now() WHERE id = $1",
          [report.content_id]
        )
        await client.query(
          "UPDATE reports SET status = 'manual_confirmed', reviewed_by = $1, reviewed_at = now() WHERE id = $2",
          [req.user!.userId, id]
        )
        await client.query(
          `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
           VALUES ($1, 'manual_hide', $2, 'hidden', $3, 'manual', '举报核实，内容隐藏（批量）')`,
          [report.content_id, report.content_status, req.user!.userId]
        )
        const { rows: [hiddenContent] } = await client.query(
          'SELECT author_id, content_type FROM contents WHERE id = $1', [report.content_id]
        )
        if (hiddenContent) {
          client.query(
            `INSERT INTO notifications (user_id, type, message, link)
             VALUES ($1, 'report_resolved', $2, $3)`,
            [hiddenContent.author_id, '你的内容因被举报核实已被隐藏，如有异议可申请申诉',
              `/${hiddenContent.content_type === 'knowledge' ? 'zhizhiwu' : hiddenContent.content_type}/${report.content_id}`]
          ).catch(() => {})
        }
        successCount++
      } else if (action === 'delete') {
        if (report.content_status === 'deleted') continue
        await client.query(
          "UPDATE contents SET status = 'deleted', updated_at = now() WHERE id = $1",
          [report.content_id]
        )
        await client.query(
          "UPDATE reports SET status = 'manual_confirmed', reviewed_by = $1, reviewed_at = now() WHERE id = $2",
          [req.user!.userId, id]
        )
        await client.query(
          `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
           VALUES ($1, 'manual_delete', $2, 'deleted', $3, 'manual', '举报核实，内容删除（批量）')`,
          [report.content_id, report.content_status, req.user!.userId]
        )
        const { rows: [deletedContent] } = await client.query(
          'SELECT author_id, content_type FROM contents WHERE id = $1', [report.content_id]
        )
        if (deletedContent) {
          client.query(
            `INSERT INTO notifications (user_id, type, message, link)
             VALUES ($1, 'report_resolved', $2, $3)`,
            [deletedContent.author_id, '你的内容因被举报核实已被删除，如有异议可申请申诉',
              `/${deletedContent.content_type === 'knowledge' ? 'zhizhiwu' : deletedContent.content_type}/${report.content_id}`]
          ).catch(() => {})
        }
        successCount++
      }
    }

    await client.query('COMMIT')
    res.json({ ok: true, count: successCount })
  } catch (err) {
    await client.query('ROLLBACK')
    console.error('Batch reports error:', err)
    res.status(500).json({ error: '批量操作失败' })
  } finally {
    client.release()
  }
})

reviewAdminRouter.get('/reports', async (req, res) => {
  try {
    const { status, page = '1', limit = '20' } = req.query as Record<string, string>
    const offset = (parseInt(page) - 1) * parseInt(limit)
    const params: unknown[] = []

    let where = ''
    if (status === 'pending') {
      where = 'AND r.status = \'pending\''
    } else if (status === 'resolved') {
      where = 'AND r.status IN (\'manual_confirmed\', \'manual_cleared\')'
    }

    const { rows } = await pool.query(
      `SELECT r.id, r.content_id AS "contentId", r.reason, r.detail, r.status,
              r.created_at AS "createdAt",
              json_build_object('id', reporter.id, 'username', reporter.username, 'avatar', reporter.avatar) AS reporter,
              c.title, c.content_type AS "contentType", c.status AS "contentStatus",
              json_build_object('id', author.id, 'username', author.username, 'avatar', author.avatar) AS author
       FROM reports r
       JOIN contents c ON r.content_id = c.id
       JOIN users reporter ON r.reporter_id = reporter.id
       JOIN users author ON c.author_id = author.id
       WHERE 1=1 ${where}
       ORDER BY r.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, parseInt(limit), offset]
    )

    let countWhere = ''
    if (status === 'pending') countWhere = "WHERE r.status = 'pending'"
    else if (status === 'resolved') countWhere = "WHERE r.status IN ('manual_confirmed', 'manual_cleared')"

    const { rows: [{ count }] } = await pool.query(
      `SELECT COUNT(*) FROM reports r ${countWhere}`
    )

    res.json({ items: rows, total: Number(count), page: parseInt(page), limit: parseInt(limit) })
  } catch (err) {
    console.error('GET /api/admin/review/reports error:', err)
    res.status(500).json({ error: '获取举报列表失败' })
  }
})

reviewAdminRouter.post('/reports/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { action } = req.body as { action: string }

    if (!['hide', 'delete', 'dismiss', 'restore'].includes(action)) {
      res.status(400).json({ error: '无效的操作' })
      return
    }

    const { rows: [report] } = await pool.query(
      'SELECT r.id, r.content_id, r.status, c.status AS content_status FROM reports r JOIN contents c ON r.content_id = c.id WHERE r.id = $1',
      [id]
    )
    if (!report) { res.status(404).json({ error: '举报不存在' }); return }

    if (action !== 'restore' && report.status !== 'pending') {
      res.status(409).json({ error: '该举报已处理' })
      return
    }

    if (action === 'dismiss') {
      await pool.query(
        "UPDATE reports SET status = 'manual_cleared', reviewed_by = $1, reviewed_at = now() WHERE id = $2",
        [req.user!.userId, id]
      )
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
         VALUES ($1, 'report_dismiss', $2, $2, $3, 'manual', '举报已忽略')`,
        [report.content_id, report.content_status, req.user!.userId]
      )
      res.json({ ok: true, action: 'dismissed' })
      return
    }

    if (action === 'hide') {
      if (report.content_status === 'hidden') {
        res.status(409).json({ error: '该内容已被隐藏' })
        return
      }
      await pool.query(
        "UPDATE contents SET status = 'hidden', updated_at = now() WHERE id = $1",
        [report.content_id]
      )
      await pool.query(
        "UPDATE reports SET status = 'manual_confirmed', reviewed_by = $1, reviewed_at = now() WHERE id = $2",
        [req.user!.userId, id]
      )
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
         VALUES ($1, 'manual_hide', $2, 'hidden', $3, 'manual', '举报核实，内容隐藏')`,
        [report.content_id, report.content_status, req.user!.userId]
      )
      // Notify author
      const { rows: [hiddenContent] } = await pool.query(
        'SELECT author_id, content_type FROM contents WHERE id = $1', [report.content_id]
      )
      if (hiddenContent) {
        createNotification({
          userId: hiddenContent.author_id,
          type: 'report_resolved',
          message: '你的内容因被举报核实已被隐藏，如有异议可申请申诉',
          link: `/${hiddenContent.content_type === 'knowledge' ? 'zhizhiwu' : hiddenContent.content_type}/${report.content_id}`,
        })
      }
      res.json({ ok: true, action: 'hidden' })
      return
    }

    if (action === 'delete') {
      if (report.content_status === 'deleted') {
        res.status(409).json({ error: '该内容已被删除' })
        return
      }
      await pool.query(
        "UPDATE contents SET status = 'deleted', updated_at = now() WHERE id = $1",
        [report.content_id]
      )
      await pool.query(
        "UPDATE reports SET status = 'manual_confirmed', reviewed_by = $1, reviewed_at = now() WHERE id = $2",
        [req.user!.userId, id]
      )
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
         VALUES ($1, 'manual_delete', $2, 'deleted', $3, 'manual', '举报核实，内容删除')`,
        [report.content_id, report.content_status, req.user!.userId]
      )
      // Notify author
      const { rows: [deletedContent] } = await pool.query(
        'SELECT author_id, content_type FROM contents WHERE id = $1', [report.content_id]
      )
      if (deletedContent) {
        createNotification({
          userId: deletedContent.author_id,
          type: 'report_resolved',
          message: '你的内容因被举报核实已被删除，如有异议可申请申诉',
          link: `/${deletedContent.content_type === 'knowledge' ? 'zhizhiwu' : deletedContent.content_type}/${report.content_id}`,
        })
      }
      res.json({ ok: true, action: 'deleted' })
      return
    }

    if (action === 'restore') {
      if (report.status !== 'manual_confirmed') {
        res.status(400).json({ error: '只能恢复已确认的举报' })
        return
      }
      if (!['hidden', 'deleted'].includes(report.content_status)) {
        res.status(400).json({ error: '该内容未被隐藏或删除，无需恢复' })
        return
      }
      const { rowCount } = await pool.query(
        "UPDATE contents SET status = 'published', updated_at = now() WHERE id = $1 AND status IN ('hidden', 'deleted')",
        [report.content_id]
      )
      if (rowCount === 0) {
        res.status(409).json({ error: '该内容状态已被他人修改，请刷新后重试' })
        return
      }
      await pool.query(
        "UPDATE reports SET status = 'manual_cleared', reviewed_by = $1, reviewed_at = now() WHERE id = $2",
        [req.user!.userId, id]
      )
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
         VALUES ($1, 'restore_report', $2, 'published', $3, 'manual', '举报处理撤销，内容恢复')`,
        [report.content_id, report.content_status, req.user!.userId]
      )
      // Notify author
      const { rows: [contentRow] } = await pool.query(
        'SELECT author_id, content_type FROM contents WHERE id = $1', [report.content_id]
      )
      if (contentRow) {
        createNotification({
          userId: contentRow.author_id,
          type: 'report_resolved',
          message: '你的内容经复核已恢复展示',
          link: `/${contentRow.content_type === 'knowledge' ? 'zhizhiwu' : contentRow.content_type}/${report.content_id}`,
        })
      }
      res.json({ ok: true, action: 'restored' })
      return
    }
  } catch (err) {
    console.error('POST /api/admin/review/reports/:id error:', err)
    res.status(500).json({ error: '举报处理失败' })
  }
})

// ── Queue ──
reviewAdminRouter.get('/queue', async (req, res) => {
  try {
    const { type, status, page = '1', limit = '20' } = req.query as Record<string, string>
    const offset = (parseInt(page) - 1) * parseInt(limit)
    const params: unknown[] = []

    let where = ''
    if (status === 'pending' || status === 'flagged' || status === 'hidden' || status === 'appealing') {
      params.push(status)
      where = `AND c.status = $${params.length}`
    } else {
      params.push('pending', 'flagged', 'hidden', 'appealing')
      where = 'AND c.status IN ($1, $2, $3, $4)'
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
    if (status === 'pending' || status === 'flagged' || status === 'hidden' || status === 'appealing') {
      countParams.push(status)
      countStatusFilter = `c.status = $${countParams.length}`
    } else {
      countStatusFilter = "c.status IN ('pending', 'flagged', 'hidden', 'appealing')"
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
        if (!['withdrawn', 'appealing', 'hidden', 'deleted'].includes(fromStatus)) {
          res.status(400).json({ error: '只能恢复已撤回、申诉中、隐藏或已删除的内容' })
          return
        }
        toStatus = 'published'
        break
      case 'withdraw': toStatus = 'withdrawn'; break
      case 'hide': toStatus = 'hidden'; break
      case 'delete': toStatus = 'deleted'; break
      default: res.status(400).json({ error: '无效操作' }); return
    }

    // Handle delete: soft delete (preserves audit trail)
    if (action === 'delete') {
      if (fromStatus === 'deleted') {
        res.status(409).json({ error: '该内容已被删除' })
        return
      }
      await pool.query(
        "UPDATE contents SET status = 'deleted', updated_at = now() WHERE id = $1",
        [id]
      )
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
         VALUES ($1, 'manual_delete', $2, 'deleted', $3, 'manual', $4)`,
        [id, fromStatus, req.user!.userId, reason || '']
      )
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

    // Update associated appeal record when processing appealed content
    if (fromStatus === 'appealing') {
      const appealAction = action === 'approve' || action === 'restore' ? 'approved' : 'rejected'
      await pool.query(
        "UPDATE appeals SET status = $1, reviewed_at = now() WHERE content_id = $2 AND status = 'pending'",
        [appealAction, id]
      ).catch(() => {})
    }

    // Notify author on admin action for hidden/appealing content
    if (fromStatus === 'hidden' || fromStatus === 'appealing') {
      const { rows: [c] } = await pool.query(
        'SELECT author_id, content_type, title FROM contents WHERE id = $1', [id]
      )
      if (c) {
        const modulePath = c.content_type === 'knowledge' ? 'zhizhiwu' : c.content_type
        let notifyMsg = ''
        if (action === 'approve' || action === 'restore') {
          notifyMsg = fromStatus === 'appealing'
            ? `你的申诉已通过，内容《${c.title}》已恢复展示`
            : `你的《${c.title}》已通过审核并恢复展示`
        } else if (action === 'reject') {
          notifyMsg = fromStatus === 'appealing'
            ? `你的申诉已被驳回，内容《${c.title}》维持违规判定${reason ? `：${reason}` : ''}`
            : `你的《${c.title}》因违反社区规范已被确认违规${reason ? `：${reason}` : ''}`
        }
        if (notifyMsg) {
          createNotification({
            userId: c.author_id,
            type: 'review_result',
            message: notifyMsg,
            link: `/${modulePath}/${id}`,
          })
        }
      }
    }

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
