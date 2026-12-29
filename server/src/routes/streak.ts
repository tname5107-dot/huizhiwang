// Streak check-in routes
import { Router } from 'express'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'

export const streakRouter = Router()

// All streak routes require authentication
streakRouter.use(authenticate)

// POST /api/streak/checkin — Check in for today
streakRouter.post('/checkin', async (req, res) => {
  try {
    const userId = req.user!.userId
    const today = new Date().toISOString().slice(0, 10)

    const { rows: [existing] } = await pool.query(
      'SELECT id FROM user_checkins WHERE user_id = $1 AND checkin_date = $2',
      [userId, today]
    )

    if (existing) {
      res.json({ ok: true, message: '今天已打卡', alreadyCheckedIn: true })
      return
    }

    await pool.query(
      'INSERT INTO user_checkins (user_id, checkin_date) VALUES ($1, $2)',
      [userId, today]
    )

    // Compute current streak
    const streak = await computeStreak(userId)

    res.json({
      ok: true,
      message: '打卡成功！',
      alreadyCheckedIn: false,
      ...streak,
    })
  } catch (err) {
    console.error('POST /api/streak/checkin error:', err)
    res.status(500).json({ error: '打卡失败' })
  }
})

// GET /api/streak — Get user streak stats
streakRouter.get('/', async (req, res) => {
  try {
    const userId = req.user!.userId
    const today = new Date().toISOString().slice(0, 10)

    const streak = await computeStreak(userId)

    // Check if already checked in today
    const { rows: [todayCheckin] } = await pool.query(
      'SELECT id FROM user_checkins WHERE user_id = $1 AND checkin_date = $2',
      [userId, today]
    )

    // Get this week's check-ins (Mon-Sun)
    const { rows: weekCheckins } = await pool.query(
      `SELECT checkin_date AS "checkinDate", EXTRACT(DOW FROM checkin_date)::int AS dow
       FROM user_checkins
       WHERE user_id = $1 AND checkin_date >= date_trunc('week', CURRENT_DATE)::date
       ORDER BY checkin_date DESC`,
      [userId]
    )

    // Get heatmap data (last 365 days)
    const { rows: heatmapData } = await pool.query(
      `SELECT checkin_date AS date, 1 AS count
       FROM user_checkins
       WHERE user_id = $1 AND checkin_date >= CURRENT_DATE - INTERVAL '365 days'
       ORDER BY checkin_date ASC`,
      [userId]
    )

    // Total check-ins
    const { rows: [totalRow] } = await pool.query(
      'SELECT COUNT(*)::int AS total FROM user_checkins WHERE user_id = $1',
      [userId]
    )

    // Longest streak ever
    const longestStreak = await computeLongestStreak(userId)

    // This week's display (Mon-Sun with fill state)
    const dayNames = ['一', '二', '三', '四', '五', '六', '日']
    const todayDayOfWeek = new Date().getDay() // 0=Sun
    const mondayOffset = todayDayOfWeek === 0 ? -6 : 1 - todayDayOfWeek
    const weekDays = dayNames.map((label, i) => {
      const d = new Date()
      d.setDate(d.getDate() + mondayOffset + i)
      const dateStr = d.toISOString().slice(0, 10)
      const checked = weekCheckins.some(c => c.checkinDate === dateStr)
      return { label, date: dateStr, checked, isToday: dateStr === today }
    })

    res.json({
      currentStreak: streak.streakDays,
      longestStreak,
      totalCheckins: totalRow?.total || 0,
      todayCheckedIn: !!todayCheckin,
      weekDays,
      heatmapData: heatmapData.map((r: any) => ({
        date: r.date,
        count: r.count,
      })),
    })
  } catch (err) {
    console.error('GET /api/streak error:', err)
    res.status(500).json({ error: '获取打卡数据失败' })
  }
})

// Helper: compute current consecutive streak
async function computeStreak(userId: string): Promise<{ streakDays: number }> {
  const { rows } = await pool.query(
    `SELECT checkin_date FROM user_checkins
     WHERE user_id = $1
     ORDER BY checkin_date DESC
     LIMIT 400`,
    [userId]
  )

  if (rows.length === 0) return { streakDays: 0 }

  const dates = rows.map((r: any) => {
    const d = new Date(r.checkin_date)
    return d.toISOString().slice(0, 10)
  })

  const today = new Date().toISOString().slice(0, 10)
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)

  // Streak must include today or yesterday
  if (dates[0] !== today && dates[0] !== yesterday) return { streakDays: 0 }

  let streak = 1
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(dates[i - 1])
    const curr = new Date(dates[i])
    const diff = Math.round((prev.getTime() - curr.getTime()) / 86400000)
    if (diff === 1) {
      streak++
    } else {
      break
    }
  }

  return { streakDays: streak }
}

// Helper: compute longest streak ever
async function computeLongestStreak(userId: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT checkin_date FROM user_checkins
     WHERE user_id = $1
     ORDER BY checkin_date ASC`,
    [userId]
  )

  if (rows.length === 0) return 0

  let longest = 1
  let current = 1

  for (let i = 1; i < rows.length; i++) {
    const prev = new Date(rows[i - 1].checkin_date)
    const curr = new Date(rows[i].checkin_date)
    const diff = Math.round((curr.getTime() - prev.getTime()) / 86400000)
    if (diff === 1) {
      current++
      longest = Math.max(longest, current)
    } else {
      current = 1
    }
  }

  return longest
}
