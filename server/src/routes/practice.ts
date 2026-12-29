// Practice routes — 分节练习：组题（不带答案）、服务端判分、作答落库
// 答案与解析只随「提交作答」的响应返回，列表接口不泄露。
import { Router } from 'express'
import { retryQuery } from '../db/pool.js'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { gradeAnswer, type QuestionAnswer, type SubmittedAnswer } from '../services/grading.js'

export const practiceRouter = Router()

/** 下发给前端的题面字段：answer / analysis 一律排除，只给空的数量供渲染输入框 */
const PRACTICE_FIELDS = `
  q.id, q.type, q.stem, q.options, q.media, q.difficulty, q.source,
  q.exam_year AS "examYear",
  CASE WHEN jsonb_typeof(q.answer->'blanks') = 'array'
       THEN jsonb_array_length(q.answer->'blanks') ELSE 0 END AS "blankCount"
`

const KPS_AGGREGATE = `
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
`

// POST /api/practice/sessions — 组一组练习（默认 10 题，随机抽题）
practiceRouter.post('/sessions', optionalAuth, async (req, res) => {
  try {
    const body = (req.body ?? {}) as { stage?: string; kp?: string; type?: string; size?: number }
    const rawSize = Number(body.size ?? 10)
    const size = Math.min(Math.max(Number.isFinite(rawSize) ? Math.round(rawSize) : 10, 1), 20)

    const params: unknown[] = []
    const conditions: string[] = [`q.status = 'published'`]

    if (body.type) {
      params.push(body.type)
      conditions.push(`q.type = $${params.length}`)
    }
    if (body.stage || body.kp) {
      params.push(body.stage || null)
      const stageParam = params.length
      params.push(body.kp || null)
      const kpParam = params.length
      conditions.push(`EXISTS (
        SELECT 1 FROM question_kps qk
        JOIN knowledge_points k ON k.id = qk.knowledge_point_id
        WHERE qk.question_id = q.id
          AND ($${stageParam}::text IS NULL OR k.stage = $${stageParam}::text)
          AND ($${kpParam}::text IS NULL OR k.code = $${kpParam}::text)
      )`)
    }

    params.push(size)
    const { rows } = await retryQuery(
      `SELECT ${PRACTICE_FIELDS}, ${KPS_AGGREGATE}
       FROM questions q
       WHERE ${conditions.join(' AND ')}
       ORDER BY random()
       LIMIT $${params.length}`,
      params
    )

    let attemptId: string | null = null
    if (req.user && rows.length > 0) {
      const { rows: [attempt] } = await retryQuery(
        `INSERT INTO attempts (user_id, mode, stage, total_count)
         VALUES ($1, 'practice', $2, $3)
         RETURNING id`,
        [req.user.userId, body.stage || null, rows.length]
      )
      attemptId = attempt?.id ?? null
    }

    res.json({ attemptId, items: rows, total: rows.length, size })
  } catch (err) {
    console.error('POST /api/practice/sessions error:', err)
    res.status(500).json({ error: '组题失败，请稍后重试' })
  }
})

// POST /api/practice/answer — 判一道题；登录时写入作答、错题本与知识点掌握度
practiceRouter.post('/answer', optionalAuth, async (req, res) => {
  try {
    const body = (req.body ?? {}) as {
      questionId?: string
      attemptId?: string | null
      answer?: { value?: unknown; blanks?: unknown[] }
      durationSec?: number
      giveUp?: boolean
    }

    if (!body.questionId) {
      res.status(400).json({ error: '缺少 questionId' })
      return
    }

    const { rows: [question] } = await retryQuery(
      `SELECT id, type, answer, analysis
       FROM questions
       WHERE id = $1 AND status = 'published'`,
      [body.questionId]
    )

    if (!question) {
      res.status(404).json({ error: '题目不存在' })
      return
    }

    const submitted: SubmittedAnswer = body.giveUp
      ? { blanks: [] }
      : {
          value: body.answer?.value,
          blanks: Array.isArray(body.answer?.blanks) ? body.answer.blanks : [],
        }

    const result = gradeAnswer(
      { type: question.type, answer: question.answer as QuestionAnswer },
      submitted
    )
    // 「我不会」直接记为错，但仍然返回答案与解析用于当场学习
    const correct = body.giveUp ? false : result.correct
    const durationSec = Number.isFinite(Number(body.durationSec))
      ? Math.max(0, Math.round(Number(body.durationSec)))
      : null
    const score = result.blanks.length > 0
      ? Math.round((result.blanks.filter(blank => blank.correct).length / result.blanks.length) * 10000) / 100
      : correct ? 100 : 0

    let saved = false
    let attemptId: string | null = null

    if (req.user && body.attemptId) {
      const userId = req.user.userId
      const { rows: [attempt] } = await retryQuery(
        `SELECT id FROM attempts
         WHERE id = $1 AND user_id = $2 AND finished_at IS NULL`,
        [body.attemptId, userId]
      )

      if (attempt) {
        saved = true
        attemptId = attempt.id

        await retryQuery(
          `INSERT INTO attempt_answers (attempt_id, question_id, user_answer, is_correct, score, duration_sec)
           VALUES ($1, $2, $3::jsonb, $4, $5, $6)
           ON CONFLICT (attempt_id, question_id) DO UPDATE SET
             user_answer = EXCLUDED.user_answer,
             is_correct = EXCLUDED.is_correct,
             score = EXCLUDED.score,
             duration_sec = EXCLUDED.duration_sec`,
          [attempt.id, question.id, JSON.stringify(submitted), correct, score, durationSec]
        )

        await retryQuery(
          `UPDATE attempts
           SET answered_count = (SELECT COUNT(*) FROM attempt_answers WHERE attempt_id = $1),
               correct_count = (SELECT COUNT(*) FROM attempt_answers WHERE attempt_id = $1 AND is_correct IS TRUE)
           WHERE id = $1`,
          [attempt.id]
        )

        if (!correct) {
          await retryQuery(
            `INSERT INTO wrong_book (user_id, question_id, wrong_count, last_wrong_at, last_answer)
             VALUES ($1, $2, 1, NOW(), $3::jsonb)
             ON CONFLICT (user_id, question_id) DO UPDATE SET
               wrong_count = wrong_book.wrong_count + 1,
               last_wrong_at = NOW(),
               last_answer = EXCLUDED.last_answer,
               mastered = FALSE,
               mastered_at = NULL`,
            [userId, question.id, JSON.stringify(submitted)]
          )
        }

        const { rows: [primaryKp] } = await retryQuery(
          `SELECT knowledge_point_id
           FROM question_kps
           WHERE question_id = $1
           ORDER BY is_primary DESC
           LIMIT 1`,
          [question.id]
        )

        if (primaryKp) {
          await retryQuery(
            `INSERT INTO kp_mastery
               (user_id, knowledge_point_id, mastery, attempt_count, correct_count, last_practiced_at, updated_at)
             VALUES ($1, $2, $3, 1, $4, NOW(), NOW())
             ON CONFLICT (user_id, knowledge_point_id) DO UPDATE SET
               attempt_count = kp_mastery.attempt_count + 1,
               correct_count = kp_mastery.correct_count + EXCLUDED.correct_count,
               mastery = ROUND(
                 (kp_mastery.correct_count + EXCLUDED.correct_count)::numeric
                 / (kp_mastery.attempt_count + 1), 3),
               last_practiced_at = NOW(),
               updated_at = NOW()`,
            [userId, primaryKp.knowledge_point_id, correct ? 1 : 0, correct ? 1 : 0]
          )
        }
      }
    }

    res.json({
      correct,
      answer: question.answer,
      analysis: question.analysis,
      blanks: result.blanks,
      score,
      saved,
      attemptId,
    })
  } catch (err) {
    console.error('POST /api/practice/answer error:', err)
    res.status(500).json({ error: '判分失败，请稍后重试' })
  }
})

// POST /api/practice/attempts/:id/finish — 收尾一次练习（得分、用时、完成时间）
practiceRouter.post('/attempts/:id/finish', authenticate, async (req, res) => {
  try {
    const rawDuration = Number((req.body ?? {}).durationSec)
    const durationSec = Number.isFinite(rawDuration) ? Math.max(0, Math.round(rawDuration)) : null

    const { rows: [attempt] } = await retryQuery(
      `UPDATE attempts
       SET answered_count = (SELECT COUNT(*) FROM attempt_answers WHERE attempt_id = attempts.id),
           correct_count = (SELECT COUNT(*) FROM attempt_answers WHERE attempt_id = attempts.id AND is_correct IS TRUE),
           duration_sec = COALESCE(
             $3::int,
             EXTRACT(EPOCH FROM (NOW() - attempts.started_at))::int
           ),
           score = ROUND(
             CASE WHEN attempts.total_count > 0
                  THEN (SELECT COUNT(*) FROM attempt_answers
                        WHERE attempt_id = attempts.id AND is_correct IS TRUE)::numeric
                       * 100 / attempts.total_count
                  ELSE 0 END, 2),
           finished_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING id,
                 total_count AS "totalCount",
                 answered_count AS "answeredCount",
                 correct_count AS "correctCount",
                 score::float AS score,
                 duration_sec AS "durationSec",
                 started_at AS "startedAt",
                 finished_at AS "finishedAt"`,
      [req.params.id, req.user!.userId, durationSec]
    )

    if (!attempt) {
      res.status(404).json({ error: '练习记录不存在' })
      return
    }

    res.json({ attempt })
  } catch (err) {
    console.error('POST /api/practice/attempts/:id/finish error:', err)
    res.status(500).json({ error: '交卷失败，请稍后重试' })
  }
})
