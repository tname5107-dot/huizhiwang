import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import cookieParser from 'cookie-parser'
import { PORT } from './config.js'
import { pool } from './db/pool.js'
import { refreshCache } from './services/autoReview.js'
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
import { startScheduler, stopScheduler } from './crawlers/scheduler.js'

const app = express()

// Trust Nginx proxy for correct client IP (rate limiting)
app.set('trust proxy', 1)

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false,
}))

app.use(cors({
  origin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN
    : process.env.NODE_ENV === 'production'
      ? true // same-origin behind Nginx, reflect request origin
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
app.use('/api', generalLimiter)

app.use(cookieParser())
app.use(express.json({ limit: '5mb' }))

app.use('/api/auth', authRouter)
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
app.use('/api/files', filesRouter)
app.use('/api/search', searchRouter)
app.use('/api/contents', contentsRouter)

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ status: 'ok', db: 'connected', timestamp: new Date().toISOString() })
  } catch {
    res.status(503).json({ status: 'error', db: 'disconnected' })
  }
})

app.use((_req, res) => {
  res.status(404).json({ error: '接口不存在' })
})

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  res.status(500).json({ error: '服务器内部错误' })
})

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
  refreshCache()
  if (process.env.ENABLE_SCHEDULER === 'true') {
    startScheduler()
  }
})

function gracefulShutdown(signal: string) {
  console.log(`\n[Server] Received ${signal}, shutting down gracefully...`)
  stopScheduler()
  server.close(async () => {
    await pool.end()
    console.log('[Server] Shutdown complete')
    process.exit(0)
  })
  setTimeout(() => { console.error('[Server] Forced shutdown'); process.exit(1) }, 10000)
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))
