import { Router } from 'express'
import { pool } from '../../db/pool.js'
import { refreshCache } from '../../services/autoReview.js'

export const forbiddenAdminRouter = Router()

forbiddenAdminRouter.get('/', async (_req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM forbidden_items ORDER BY created_at DESC')
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取禁止项列表失败' })
  }
})

forbiddenAdminRouter.post('/', async (req, res) => {
  try {
    const { name, description, match_type, match_value } = req.body
    if (!name?.trim() || !match_type || !match_value?.trim()) {
      res.status(400).json({ error: '参数不完整' })
      return
    }

    const { rows: [item] } = await pool.query(
      `INSERT INTO forbidden_items (name, description, match_type, match_value, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [name.trim(), description || '', match_type, match_value.trim(), req.user!.userId]
    )

    refreshCache()
    res.json(item)
  } catch (err) {
    res.status(500).json({ error: '添加禁止项失败' })
  }
})

forbiddenAdminRouter.put('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { name, description, match_type, match_value, is_active } = req.body

    const { rows: [item] } = await pool.query(
      `UPDATE forbidden_items SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        match_type = COALESCE($3, match_type),
        match_value = COALESCE($4, match_value),
        is_active = COALESCE($5, is_active)
       WHERE id = $6 RETURNING *`,
      [name?.trim() || null, description !== undefined ? description : null,
       match_type || null, match_value?.trim() || null,
       is_active !== undefined ? is_active : null, id]
    )

    if (!item) { res.status(404).json({ error: '禁止项不存在' }); return }

    refreshCache()
    res.json(item)
  } catch (err) {
    res.status(500).json({ error: '更新禁止项失败' })
  }
})

forbiddenAdminRouter.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params
    await pool.query('DELETE FROM forbidden_items WHERE id = $1', [id])
    refreshCache()
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '删除禁止项失败' })
  }
})
