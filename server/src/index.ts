import { PORT } from './config.js'
import { pool } from './db/pool.js'
import { refreshCache } from './services/autoReview.js'
import { createApp } from './app.js'
import { startScheduler, stopScheduler } from './crawlers/scheduler.js'
import { startColumnScheduler, stopColumnScheduler } from './services/column/scheduler.js'

const app = createApp()

// 兜底：Express 4 不会捕获 async 路由里抛出的 rejection，Node 22 默认会因此直接退出进程。
// 数据库/网络瞬时抖动不应该让整个站点下线，这里统一兜住并记录日志。
process.on('unhandledRejection', (reason) => {
  console.error('[Server] Unhandled rejection (kept alive):', reason)
})

process.on('uncaughtException', (err: any) => {
  console.error('[Server] Uncaught exception:', err)
  const msg = String(err?.message ?? err)
  const transient = /Connection terminated|ECONNRESET|ETIMEDOUT|ECONNREFUSED|EPIPE|terminating connection|timeout/i.test(msg)
  if (!transient) process.exit(1)
})

const server = app.listen(PORT, async () => {
  console.log(`Server running on http://localhost:${PORT}`)
  try {
    await refreshCache()
  } catch (err) {
    console.warn('[Server] refreshCache failed at startup (will retry on demand):', (err as any)?.message ?? err)
  }
  if (process.env.ENABLE_SCHEDULER === 'true') {
    startScheduler()
    startColumnScheduler()
  }
})

function gracefulShutdown(signal: string) {
  console.log(`\n[Server] Received ${signal}, shutting down gracefully...`)
  stopScheduler()
  stopColumnScheduler()
  server.close(async () => {
    await pool.end()
    console.log('[Server] Shutdown complete')
    process.exit(0)
  })
  setTimeout(() => { console.error('[Server] Forced shutdown'); process.exit(1) }, 10000)
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))
