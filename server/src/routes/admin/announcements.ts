import { Router } from 'express'
import { pool } from '../../db/pool.js'

export const announcementsAdminRouter = Router()

// List all announcements (including inactive)
announcementsAdminRouter.get('/', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.id, a.title, a.content, a.priority, a.active,
              json_build_object('id', u.id, 'username', u.username, 'avatar', u.avatar) AS author,
              a.created_at AS "createdAt", a.updated_at AS "updatedAt"
       FROM announcements a JOIN users u ON a.author_id = u.id
       ORDER BY a.priority DESC, a.created_at DESC
       LIMIT 50`
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/admin/announcements error:', err)
    res.status(500).json({ error: '获取公告列表失败' })
  }
})

// Create
announcementsAdminRouter.post('/', async (req, res) => {
  try {
    const { title, content, priority = 0, active = true } = req.body
    if (!title?.trim() || !content?.trim()) {
      res.status(400).json({ error: '标题和内容不能为空' })
      return
    }
    const { rows: [ann] } = await pool.query(
      `INSERT INTO announcements (title, content, author_id, priority, active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title, content, priority, active, created_at AS "createdAt", updated_at AS "updatedAt"`,
      [title.trim(), content.trim(), req.user!.userId, priority, active]
    )
    res.status(201).json(ann)
  } catch (err) {
    console.error('POST /api/admin/announcements error:', err)
    res.status(500).json({ error: '创建公告失败' })
  }
})

// Update
announcementsAdminRouter.put('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { title, content, priority, active } = req.body

    const { rows: [existing] } = await pool.query('SELECT id FROM announcements WHERE id = $1', [id])
    if (!existing) { res.status(404).json({ error: '公告不存在' }); return }

    const updates: string[] = []
    const params: unknown[] = []
    if (title !== undefined) { params.push(title); updates.push(`title = $${params.length}`) }
    if (content !== undefined) { params.push(content); updates.push(`content = $${params.length}`) }
    if (priority !== undefined) { params.push(priority); updates.push(`priority = $${params.length}`) }
    if (active !== undefined) { params.push(active); updates.push(`active = $${params.length}`) }
    updates.push('updated_at = now()')
    params.push(id)

    await pool.query(`UPDATE announcements SET ${updates.join(', ')} WHERE id = $${params.length}`, params)
    res.json({ ok: true })
  } catch (err) {
    console.error('PUT /api/admin/announcements/:id error:', err)
    res.status(500).json({ error: '更新公告失败' })
  }
})

// Delete
announcementsAdminRouter.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { rows: [existing] } = await pool.query('SELECT id FROM announcements WHERE id = $1', [id])
    if (!existing) { res.status(404).json({ error: '公告不存在' }); return }
    await pool.query('DELETE FROM announcements WHERE id = $1', [id])
    res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/admin/announcements/:id error:', err)
    res.status(500).json({ error: '删除公告失败' })
  }
})
