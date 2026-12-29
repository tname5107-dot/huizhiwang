// Question bank routes — 题库读取（学/练/考 共用的题目查询）
import { Router } from 'express'
import { retryQuery } from '../db/pool.js'

export const questionsRouter = Router()

// 题目接口只给题面：answer / analysis 走「提交作答」后的判分响应，避免前端直接读到答案
const QUESTION_FIELDS = `
  q.id, q.type, q.stem, q.options, q.media,
  q.difficulty, q.source, q.exam_year AS "examYear", q.status,
  q.created_at AS "createdAt"
`

// GET /api/questions/kps — 知识点列表（可按 stage / parent 过滤）
questionsRouter.get('/kps', async (req, res) => {
  try {
    const { stage, parent } = req.query
    const params: unknown[] = []
    const conditions: string[] = []

    if (stage) {
      params.push(stage)
      conditions.push(`stage = $${params.length}`)
    }
    if (parent) {
      params.push(parent)
      conditions.push(`parent_id = $${params.length}`)
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const { rows } = await retryQuery(
      `SELECT k.id, k.code, k.stage, k.textbook, k.parent_id AS "parentId", k.title, k.summary,
              k.difficulty, k.sort_order AS "sortOrder",
              count(qk.question_id) FILTER (WHERE q.status = 'published')::int AS "questionCount"
       FROM knowledge_points k
       LEFT JOIN question_kps qk ON qk.knowledge_point_id = k.id
       LEFT JOIN questions q ON q.id = qk.question_id
       ${where.replace(/\b(stage|parent_id)\b/g, 'k.$1')}
       GROUP BY k.id
       ORDER BY k.stage, k.sort_order, k.code`,
      params
    )
    res.json({ items: rows })
  } catch (err) {
    console.error('GET /api/questions/kps error:', err)
    res.status(500).json({ error: '获取知识点失败' })
  }
})

// GET /api/questions — 题目列表（默认只返回已发布题目）
questionsRouter.get('/', async (req, res) => {
  try {
    const { stage, type, kp, difficulty, limit = '50', offset = '0' } = req.query
    const params: unknown[] = []
    const conditions: string[] = [`q.status = 'published'`]

    if (type) {
      params.push(type)
      conditions.push(`q.type = $${params.length}`)
    }
    if (difficulty) {
      params.push(parseInt(difficulty as string, 10))
      conditions.push(`q.difficulty = $${params.length}`)
    }
    if (stage || kp) {
      params.push(stage || null)
      const stageParam = params.length
      params.push(kp || null)
      const kpParam = params.length
      conditions.push(`EXISTS (
        SELECT 1 FROM question_kps qk
        JOIN knowledge_points k ON k.id = qk.knowledge_point_id
        WHERE qk.question_id = q.id
          AND ($${stageParam}::text IS NULL OR k.stage = $${stageParam}::text)
          AND ($${kpParam}::text IS NULL OR k.code = $${kpParam}::text)
      )`)
    }

    const where = `WHERE ${conditions.join(' AND ')}`
    const filterParams = [...params]
    params.push(Math.min(parseInt(limit as string, 10) || 50, 200))
    const limitParam = params.length
    params.push(Math.max(parseInt(offset as string, 10) || 0, 0))
    const offsetParam = params.length

    const { rows } = await retryQuery(
      `SELECT ${QUESTION_FIELDS},
              COALESCE(
                (SELECT json_agg(json_build_object(
                          'id', k.id, 'code', k.code, 'title', k.title,
                          'stage', k.stage, 'isPrimary', qk.is_primary)
                        ORDER BY qk.is_primary DESC)
                 FROM question_kps qk
                 JOIN knowledge_points k ON k.id = qk.knowledge_point_id
                 WHERE qk.question_id = q.id),
                '[]'::json
              ) AS kps
       FROM questions q
       ${where}
       ORDER BY q.difficulty, q.created_at, q.id
       LIMIT $${limitParam} OFFSET $${offsetParam}`,
      params
    )

    const { rows: [{ count }] } = await retryQuery(
      `SELECT COUNT(*)::int AS count FROM questions q ${where}`,
      filterParams
    )

    res.json({ items: rows, total: count })
  } catch (err) {
    console.error('GET /api/questions error:', err)
    res.status(500).json({ error: '获取题目失败' })
  }
})

// GET /api/questions/:id — 单题详情
questionsRouter.get('/:id', async (req, res) => {
  try {
    const { rows: [question] } = await retryQuery(
      `SELECT ${QUESTION_FIELDS}
       FROM questions q
       WHERE q.id = $1 AND q.status = 'published'`,
      [req.params.id]
    )

    if (!question) {
      res.status(404).json({ error: '题目不存在' })
      return
    }

    const { rows: kps } = await retryQuery(
      `SELECT k.id, k.code, k.title, k.stage, k.textbook, qk.is_primary AS "isPrimary"
       FROM question_kps qk
       JOIN knowledge_points k ON k.id = qk.knowledge_point_id
       WHERE qk.question_id = $1
       ORDER BY qk.is_primary DESC, k.code`,
      [req.params.id]
    )

    res.json({ ...question, kps })
  } catch (err) {
    console.error('GET /api/questions/:id error:', err)
    res.status(500).json({ error: '获取题目失败' })
  }
})
