import { Router } from 'express'
import { pool } from '../../db/pool.js'
import { refreshCache } from '../../services/autoReview.js'

export const keywordsAdminRouter = Router()

keywordsAdminRouter.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM keywords ORDER BY created_at DESC')
    res.json(rows)
  } catch (err) {
    res.status(500).json({ error: '获取关键词列表失败' })
  }
})

keywordsAdminRouter.post('/', async (req, res) => {
  try {
    const { word, severity, category } = req.body
    if (!word?.trim() || !severity) { res.status(400).json({ error: '参数不完整' }); return }

    const { rows: [kw] } = await pool.query(
      `INSERT INTO keywords (word, severity, category, created_by) VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [word.trim(), severity, category || '', req.user!.userId]
    )

    refreshCache()
    res.json(kw)
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(409).json({ error: '该关键词已存在' })
      return
    }
    res.status(500).json({ error: '添加关键词失败' })
  }
})

keywordsAdminRouter.put('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { word, severity, category } = req.body

    const { rows: [kw] } = await pool.query(
      'UPDATE keywords SET word = COALESCE($1, word), severity = COALESCE($2, severity), category = COALESCE($3, category) WHERE id = $4 RETURNING *',
      [word?.trim() || null, severity || null, category || null, id]
    )

    if (!kw) { res.status(404).json({ error: '关键词不存在' }); return }

    refreshCache()
    res.json(kw)
  } catch (err) {
    res.status(500).json({ error: '更新关键词失败' })
  }
})

keywordsAdminRouter.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params
    await pool.query('DELETE FROM keywords WHERE id = $1', [id])
    refreshCache()
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: '删除关键词失败' })
  }
})
