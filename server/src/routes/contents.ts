import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'
import { updateContent } from '../services/contentService.js'

export const contentsRouter = Router()

contentsRouter.put('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { title, body, summary, tags, extra } = req.body as {
      title?: string; body?: string; summary?: string; tags?: string[]; extra?: Record<string, unknown>
    }

    if (!title && !body && !summary && !tags && !extra) {
      res.status(400).json({ error: '没有要更新的字段' })
      return
    }

    const updated = await updateContent(id, { title, body, summary, tags, extra }, req.user!.userId, req.user!.role as 'user' | 'admin')
    res.json(updated)
  } catch (err: any) {
    if (err.statusCode === 404) {
      res.status(404).json({ error: err.message })
      return
    }
    if (err.statusCode === 403) {
      res.status(403).json({ error: err.message })
      return
    }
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
