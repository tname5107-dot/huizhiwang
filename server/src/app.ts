import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import cookieParser from 'cookie-parser'
import { csrfProtection } from './middleware/csrf.js'
import { pool } from './db/pool.js'
import { authRouter } from './routes/auth.js'
import { knowledgeRouter } from './routes/knowledge.js'
import { communityRouter } from './routes/community.js'
import { collaborationRouter } from './routes/collaboration.js'
import { newsRouter } from './routes/news.js'
import { usersRouter } from './routes/users.js'
import { messagesRouter } from './routes/messages.js'
import { bookmarksRouter } from './routes/bookmarks.js'
import { likesRouter } from './routes/likes.js'
import { trendingRouter } from './routes/trending.js'
import { friendsRouter } from './routes/friends.js'
import { notificationsRouter } from './routes/notifications.js'
import { leaderboardRouter } from './routes/leaderboard.js'
import { reportsRouter } from './routes/reports.js'
import { appealsRouter } from './routes/appeals.js'
import { adminRouter } from './routes/admin/index.js'
import { filesRouter } from './routes/files.js'
import { searchRouter } from './routes/search.js'
import { contentsRouter } from './routes/contents.js'
import { statsRouter } from './routes/stats.js'
import { settingsRouter } from './routes/settings.js'
import { announcementsRouter } from './routes/announcements.js'
import { errorsRouter } from './routes/errors.js'
import { aiRouter } from './routes/ai.js'
import { columnRouter } from './routes/column.js'
import { imageGenRouter } from './routes/admin/imageGen.js'
import { agentRouter } from './routes/agent.js'
import { writingRouter } from './routes/writing.js'
import { learningPathsRouter } from './routes/learningPaths.js'
import { figuresRouter } from './routes/figures.js'
import { streakRouter } from './routes/streak.js'
import { plannerRouter } from './routes/planner.js'
import { questionsRouter } from './routes/questions.js'
import { practiceRouter } from './routes/practice.js'
import { trackRouter } from './routes/track.js'

export function createApp() {
  const app = express()

  app.set('trust proxy', 1)

  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  }))

  app.use(cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN
      : process.env.NODE_ENV === 'production'
        ? true
        : ['http://localhost:5173', 'http://localhost:3001'],
    credentials: true,
  }))

  const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 100,
    message: { error: '请求过于频繁，请稍后再试' },
    standardHeaders: true,
    legacyHeaders: false,
  })
  app.use(cookieParser())
  app.use(express.json({ limit: '5mb' }))

  // 埋点上报：独立限流，且不参与 CSRF 校验（首次进站时 csrf cookie 可能尚未写入）
  const trackLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
  })
  app.use('/api/track', trackLimiter, trackRouter)

  app.use('/api', generalLimiter)

  app.use('/api/auth', authRouter)

  // CSRF protection for state-changing requests (after auth routes, which set the token)
  app.use('/api', csrfProtection)

  app.use('/api/knowledge', knowledgeRouter)
  app.use('/api/community', communityRouter)
  app.use('/api/collaboration', collaborationRouter)
  app.use('/api/news', newsRouter)
  app.use('/api/users', usersRouter)
  app.use('/api/messages', messagesRouter)
  app.use('/api/bookmarks', bookmarksRouter)
  app.use('/api/likes', likesRouter)
  app.use('/api/trending', trendingRouter)
  app.use('/api/friends', friendsRouter)
  app.use('/api/notifications', notificationsRouter)
  app.use('/api/leaderboard', leaderboardRouter)
  app.use('/api/reports', reportsRouter)
  app.use('/api/appeals', appealsRouter)
  app.use('/api/admin', adminRouter)
  app.use('/api/admin/image-gen', imageGenRouter)
  app.use('/api/files', filesRouter)
  app.use('/api/search', searchRouter)
  app.use('/api/contents', contentsRouter)
  app.use('/api/stats', statsRouter)
  app.use('/api/ai', aiRouter)
  app.use('/api/column', columnRouter)
  app.use('/api/agent', agentRouter)
  app.use('/api/writing', writingRouter)
  app.use('/api/learning-paths', learningPathsRouter)
  app.use('/api/figures', figuresRouter)
  app.use('/api/planner', plannerRouter)
  app.use('/api/questions', questionsRouter)
  app.use('/api/practice', practiceRouter)
  app.use('/api/streak', streakRouter)
  app.use('/api/announcements', announcementsRouter)
  app.use('/api/errors', errorsRouter)

  app.get('/api/settings/email/verify/:token', async (req, res) => {
    try {
      const { token } = req.params
      const { rows: [user] } = await pool.query(
        'SELECT id FROM users WHERE email_verify_token = $1',
        [token]
      )
      if (!user) {
        res.status(400).json({ error: '验证链接无效或已过期' })
        return
      }
      await pool.query(
        "UPDATE users SET email_verified = true, email_verify_token = NULL, updated_at = now() WHERE id = $1",
        [user.id]
      )
      res.redirect('/settings?verified=true')
    } catch (err) {
      console.error('Email verify error:', err)
      res.status(500).json({ error: '验证失败' })
    }
  })

  app.use('/api/settings', settingsRouter)

  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1')
      res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() })
    } catch {
      res.status(503).json({ status: 'error', db: 'disconnected' })
    }
  })

  // 单端口部署：托管前端构建产物 dist/，并为 SPA 路由提供 index.html 回退
  const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist')
  if (fs.existsSync(distDir)) {
    // redirect: false 避免 /materials 这类与前端路由同名的静态目录被 301 到尾斜杠
    app.use(express.static(distDir, { redirect: false }))
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next()
      res.sendFile(path.join(distDir, 'index.html'))
    })
  }

  app.use((_req, res) => {
    res.status(404).json({ error: '接口不存在' })
  })

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err)
    res.status(500).json({ error: '服务器内部错误' })
  })

  // ── 每日 6:00 AM 定时任务：全量用户摘要 + 复习提醒 ──
  import('node-cron').then(({ default: cron }) => {
    cron.schedule('0 6 * * *', async () => {
      console.log('[cron] 6AM daily agent job started')
      try {
        const { rows } = await pool.query(
          `SELECT user_id FROM user_profiles
           WHERE last_active_at > NOW() - INTERVAL '7 days'`
        )
        for (const { user_id } of rows) {
          try {
            const { generateDailyDigest, checkReviewNudge } =
              await import('./services/agent/reminderService.js')
            await generateDailyDigest(user_id)
            await checkReviewNudge(user_id)
          } catch (err) {
            console.error(`Daily job failed for user ${user_id}:`, err)
          }
        }
        console.log(`[cron] 6AM daily agent job completed for ${rows.length} users`)
      } catch (err) {
        console.error('[cron] 6AM daily agent job error:', err)
      }
    })
    console.log('[cron] Agent daily job scheduled at 6:00 AM')
  }).catch(err => console.error('[cron] Failed to load node-cron:', err))

  return app
}
