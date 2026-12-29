import { Router } from 'express'
import { retryQuery } from '../../db/pool.js'

export const analyticsAdminRouter = Router()

const RANGE_START = `
  ((NOW() AT TIME ZONE 'Asia/Shanghai')::date - ($1::int - 1))::timestamp AT TIME ZONE 'Asia/Shanghai'
`

function parseDays(raw: unknown): number {
  const n = Number(raw)
  return [7, 30, 90].includes(n) ? n : 7
}

async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn()
  } catch (err: any) {
    console.warn(`[analytics] ${label} failed:`, err?.message ?? err)
    return fallback
  }
}

analyticsAdminRouter.get('/overview', async (req, res) => {
  const days = parseDays(req.query.days)

  const [daily, totals, sources, pages, devices, kpRows, questionRows] = await Promise.all([
    // 每日趋势：访客 / 浏览 / 新注册 / 练习人数 / 练习次数
    safe(
      'daily',
      async () => {
        const r = await retryQuery(
          `WITH days AS (
             SELECT generate_series(
               (NOW() AT TIME ZONE 'Asia/Shanghai')::date - ($1::int - 1),
               (NOW() AT TIME ZONE 'Asia/Shanghai')::date,
               '1 day'
             )::date AS day
           ),
           pv AS (
             SELECT (created_at AT TIME ZONE 'Asia/Shanghai')::date AS day,
                    COUNT(DISTINCT visitor_id)::int AS visitors,
                    COUNT(*)::int AS views
             FROM page_views WHERE created_at >= ${RANGE_START}
             GROUP BY 1
           ),
           nu AS (
             SELECT (created_at AT TIME ZONE 'Asia/Shanghai')::date AS day, COUNT(*)::int AS new_users
             FROM users WHERE created_at >= ${RANGE_START} GROUP BY 1
           ),
           at AS (
             SELECT (started_at AT TIME ZONE 'Asia/Shanghai')::date AS day,
                    COUNT(DISTINCT user_id)::int AS learners,
                    COUNT(*)::int AS attempts
             FROM attempts WHERE started_at >= ${RANGE_START} GROUP BY 1
           )
           SELECT to_char(days.day, 'YYYY-MM-DD') AS date,
                  COALESCE(pv.visitors, 0) AS visitors,
                  COALESCE(pv.views, 0) AS views,
                  COALESCE(nu.new_users, 0) AS new_users,
                  COALESCE(at.learners, 0) AS learners,
                  COALESCE(at.attempts, 0) AS attempts
           FROM days
           LEFT JOIN pv ON pv.day = days.day
           LEFT JOIN nu ON nu.day = days.day
           LEFT JOIN at ON at.day = days.day
           ORDER BY days.day`,
          [days],
        )
        return r.rows
      },
      [] as any[],
    ),

    // 区间汇总
    safe(
      'totals',
      async () => {
        const r = await retryQuery(
          `SELECT
             (SELECT COUNT(DISTINCT visitor_id) FROM page_views WHERE created_at >= ${RANGE_START})::int AS visitors,
             (SELECT COUNT(*) FROM page_views WHERE created_at >= ${RANGE_START})::int AS views,
             (SELECT COUNT(*) FROM users WHERE created_at >= ${RANGE_START})::int AS new_users,
             (SELECT COUNT(*) FROM users)::int AS total_users,
             (SELECT COUNT(DISTINCT user_id) FROM attempts WHERE started_at >= ${RANGE_START})::int AS learners,
             (SELECT COUNT(*) FROM attempts WHERE started_at >= ${RANGE_START})::int AS attempts,
             (SELECT COUNT(*) FROM attempt_answers WHERE created_at >= ${RANGE_START} AND is_correct IS NOT NULL)::int AS answers,
             (SELECT COUNT(*) FROM attempt_answers WHERE created_at >= ${RANGE_START} AND is_correct = TRUE)::int AS correct_answers`,
          [days],
        )
        return r.rows[0] ?? {}
      },
      {} as any,
    ),

    // 来源渠道（首次进入时带 utm_source / ?src= 的归到对应渠道，其余算直接访问）
    safe(
      'sources',
      async () => {
        const r = await retryQuery(
          `SELECT COALESCE(NULLIF(utm_source, ''), '直接访问') AS source,
                  COUNT(DISTINCT visitor_id)::int AS visitors,
                  COUNT(*)::int AS views,
                  COUNT(DISTINCT visitor_id) FILTER (WHERE user_id IS NOT NULL)::int AS logged_visitors
           FROM page_views WHERE created_at >= ${RANGE_START}
           GROUP BY 1
           ORDER BY visitors DESC, views DESC
           LIMIT 8`,
          [days],
        )
        return r.rows
      },
      [] as any[],
    ),

    // 热门页面
    safe(
      'pages',
      async () => {
        const r = await retryQuery(
          `SELECT path,
                  COUNT(DISTINCT visitor_id)::int AS visitors,
                  COUNT(*)::int AS views
           FROM page_views WHERE created_at >= ${RANGE_START}
           GROUP BY path
           ORDER BY views DESC, visitors DESC
           LIMIT 10`,
          [days],
        )
        return r.rows
      },
      [] as any[],
    ),

    // 设备分布
    safe(
      'devices',
      async () => {
        const r = await retryQuery(
          `SELECT COALESCE(device, 'other') AS device, COUNT(DISTINCT visitor_id)::int AS visitors
           FROM page_views WHERE created_at >= ${RANGE_START}
           GROUP BY 1 ORDER BY visitors DESC`,
          [days],
        )
        return r.rows
      },
      [] as any[],
    ),

    // 知识点正确率最弱榜（至少 3 次作答才上榜）
    safe(
      'weakKps',
      async () => {
        const r = await retryQuery(
          `SELECT kp.id, kp.title, kp.code, kp.stage,
                  COUNT(*)::int AS answers,
                  COUNT(*) FILTER (WHERE aa.is_correct)::int AS correct
           FROM attempt_answers aa
           JOIN question_kps qk ON qk.question_id = aa.question_id AND qk.is_primary = TRUE
           JOIN knowledge_points kp ON kp.id = qk.knowledge_point_id
           WHERE aa.created_at >= ${RANGE_START} AND aa.is_correct IS NOT NULL
           GROUP BY kp.id, kp.title, kp.code, kp.stage
           HAVING COUNT(*) >= 3
           ORDER BY (COUNT(*) FILTER (WHERE aa.is_correct))::numeric / COUNT(*) ASC, COUNT(*) DESC
           LIMIT 8`,
          [days],
        )
        return r.rows
      },
      [] as any[],
    ),

    // 错得最多的题目榜
    safe(
      'hardQuestions',
      async () => {
        const r = await retryQuery(
          `SELECT q.id, LEFT(regexp_replace(q.stem, '\\s+', ' ', 'g'), 52) AS stem,
                  q.type, q.difficulty,
                  COUNT(*)::int AS answers,
                  COUNT(*) FILTER (WHERE aa.is_correct)::int AS correct
           FROM attempt_answers aa
           JOIN questions q ON q.id = aa.question_id
           WHERE aa.created_at >= ${RANGE_START} AND aa.is_correct IS NOT NULL
           GROUP BY q.id, q.stem, q.type, q.difficulty
           HAVING COUNT(*) >= 3
           ORDER BY (COUNT(*) FILTER (WHERE aa.is_correct))::numeric / COUNT(*) ASC, COUNT(*) DESC
           LIMIT 8`,
          [days],
        )
        return r.rows
      },
      [] as any[],
    ),
  ])

  const withAccuracy = (rows: any[]) =>
    rows.map((r) => ({
      ...r,
      accuracy: r.answers > 0 ? Math.round((r.correct / r.answers) * 100) : null,
    }))

  const t = totals as Record<string, number>
  res.json({
    range: days,
    generatedAt: new Date().toISOString(),
    totals: {
      ...t,
      accuracy: t.answers > 0 ? Math.round((t.correct_answers / t.answers) * 100) : null,
    },
    daily,
    sources,
    pages,
    devices,
    weakKps: withAccuracy(kpRows),
    hardQuestions: withAccuracy(questionRows),
  })
})
