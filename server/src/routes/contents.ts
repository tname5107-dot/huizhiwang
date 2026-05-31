import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'
import { autoReview } from '../services/autoReview.js'

export const contentsRouter = Router()

contentsRouter.put('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { title, body, summary, tags, extra } = req.body as {
      title?: string; body?: string; summary?: string; tags?: string[]; extra?: Record<string, unknown>
    }

    const updates: string[] = []
    const params: unknown[] = []
    let idx = 1

    if (title !== undefined) { updates.push(`title = $${idx++}`); params.push(title) }
    if (body !== undefined) { updates.push(`body = $${idx++}`); params.push(body) }
    if (summary !== undefined) { updates.push(`summary = $${idx++}`); params.push(summary) }
    if (tags !== undefined) { updates.push(`tags = $${idx++}`); params.push(tags) }
    if (extra !== undefined) {
      updates.push(`extra = extra || $${idx++}::jsonb`)
      params.push(JSON.stringify(extra))
    }

    if (updates.length === 0) {
      res.status(400).json({ error: '没有要更新的字段' })
      return
    }

    // Fetch current content for permission check
    const { rows: [content] } = await pool.query(
      'SELECT author_id AS "authorId", status FROM contents WHERE id = $1',
      [id]
    )
    if (!content) { res.status(404).json({ error: '内容不存在' }); return }

    const isAdmin = req.user!.role === 'admin'
    const isAuthor = req.user!.userId === content.authorId

    if (!isAdmin && !isAuthor) {
      res.status(403).json({ error: '无权编辑此内容' })
      return
    }

    if (!isAdmin && content.status === 'appealing') {
      res.status(403).json({ error: '申诉中的内容暂时无法编辑' })
      return
    }

    updates.push(`updated_at = now()`)

    if (isAdmin) {
      // Admin edit: direct save, no re-review
      params.push(id)
      await pool.query(
        `UPDATE contents SET ${updates.join(', ')} WHERE id = $${idx}`,
        params
      )

      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
         VALUES ($1, 'admin_edit', $2, $2, $3, 'manual', '管理员编辑')`,
        [id, content.status, req.user!.userId]
      )
    } else {
      // User edit: revert to pending, re-trigger autoReview
      updates.push(`status = 'pending'`)
      params.push(id)
      await pool.query(
        `UPDATE contents SET ${updates.join(', ')} WHERE id = $${idx}`,
        params
      )

      // Re-run auto review
      const reviewResult = autoReview(
        (title ?? '') || '',
        (body ?? '') || ''
      )

      let newStatus = 'pending'
      let reviewAction = 'edit'
      if (reviewResult.decision === 'reject') {
        newStatus = 'rejected'
        reviewAction = 'edit_rejected'
      } else if (reviewResult.decision === 'escalate') {
        newStatus = 'flagged'
        reviewAction = 'edit_flagged'
      } else {
        newStatus = 'published'
      }

      await pool.query('UPDATE contents SET status = $1, updated_at = now() WHERE id = $2', [newStatus, id])

      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
         VALUES ($1, $2, $3, $4, $5, 'auto', $6)`,
        [id, reviewAction, content.status, newStatus, req.user!.userId, reviewResult.reason || '用户编辑后重新审核']
      )
    }

    // Return updated content
    const { rows: [updated] } = await pool.query(
      `SELECT c.id, c.content_type AS "contentType", c.title, c.summary, c.body,
              c.extra, c.tags, c.status, c.source, c.author_id AS "authorId",
              c.created_at AS "createdAt", c.updated_at AS "updatedAt",
              c.likes_count AS "likesCount", c.comments_count AS "commentsCount",
              c.bookmarks_count AS "bookmarksCount", c.views_count AS "viewsCount",
              c.hotness, c.featured
       FROM contents c WHERE c.id = $1`,
      [id]
    )

    res.json(updated)
  } catch (err) {
    console.error('PUT /api/contents/:id error:', err)
    res.status(500).json({ error: '编辑失败' })
  }
})

contentsRouter.delete('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params

    const { rows: [content] } = await pool.query(
      'SELECT author_id AS "authorId", status FROM contents WHERE id = $1',
      [id]
    )
    if (!content) { res.status(404).json({ error: '内容不存在' }); return }

    const isAdmin = req.user!.role === 'admin'
    const isAuthor = req.user!.userId === content.authorId

    if (!isAdmin && !isAuthor) {
      res.status(403).json({ error: '无权删除此内容' })
      return
    }

    if (!isAdmin && content.status === 'appealing') {
      res.status(403).json({ error: '申诉中的内容暂时无法删除' })
      return
    }

    await pool.query(
      `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_id, operator_type, reason)
       VALUES ($1, 'manual_delete', $2, 'deleted', $3, 'manual', $4)`,
      [id, content.status, req.user!.userId, '用户删除']
    )

    await pool.query('DELETE FROM contents WHERE id = $1', [id])

    res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/contents/:id error:', err)
    res.status(500).json({ error: '删除失败' })
  }
})
