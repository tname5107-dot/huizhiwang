import { Router } from 'express'
import { optionalAuth } from '../middleware/auth.js'
import { pool } from '../db/pool.js'

export const trackRouter = Router()

const BOT_RE = /bot|spider|crawl|slurp|bingpreview|facebookexternalhit|headless/i
const recent = new Map<string, number>()

/** 同一个访客 60 秒内重复访问同一路径只记一次（避免刷新/StrictMode 重复计数） */
function isDuplicate(key: string, windowMs = 60_000): boolean {
  const now = Date.now()
  const last = recent.get(key)
  if (last && now - last < windowMs) return true
  recent.set(key, now)
  if (recent.size > 5000) {
    for (const [k, t] of recent) {
      if (now - t > windowMs) recent.delete(k)
    }
    if (recent.size > 20000) recent.clear()
  }
  return false
}

function detectDevice(ua: string): 'mobile' | 'tablet' | 'desktop' | 'other' {
  if (/ipad|tablet/i.test(ua)) return 'tablet'
  if (/mobile|iphone|android/i.test(ua)) return 'mobile'
  if (/windows|macintosh|linux|cros/i.test(ua)) return 'desktop'
  return 'other'
}

trackRouter.post('/', optionalAuth, (req, res) => {
  // 立即返回，不阻塞前端渲染；写入失败只打日志
  res.status(204).end()

  try {
    const ua = String(req.headers['user-agent'] || '')
    if (!ua || BOT_RE.test(ua)) return

    const body = (req.body || {}) as Record<string, unknown>
    const rawPath = typeof body.path === 'string' ? body.path : ''
    const path = rawPath.split(/[?#]/)[0].slice(0, 200)
    if (!path.startsWith('/') || path.startsWith('/api') || path.startsWith('/admin')) return

    const visitorId = String(body.visitorId || '')
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(visitorId)) return

    const sessionId = typeof body.sessionId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(body.sessionId)
      ? body.sessionId
      : null

    let referrerHost: string | null = typeof body.referrerHost === 'string' ? body.referrerHost.toLowerCase().slice(0, 80) : null
    if (referrerHost && !/^[a-z0-9.-]+(:\d+)?$/.test(referrerHost)) referrerHost = null

    let utmSource: string | null = typeof body.source === 'string' ? body.source.trim().toLowerCase() : null
    if (utmSource && (!/^[\w\-. \u4e00-\u9fa5]{1,40}$/.test(utmSource) || utmSource === 'direct')) utmSource = null

    if (isDuplicate(`${visitorId}|${path}`)) return

    const userId = req.user?.userId ?? null

    pool
      .query(
        `INSERT INTO page_views (visitor_id, session_id, user_id, path, referrer_host, utm_source, device)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [visitorId, sessionId, userId, path, referrerHost, utmSource, detectDevice(ua)],
      )
      .catch((err) => {
        console.warn('[track] insert failed:', err?.message ?? err)
      })
  } catch (err: any) {
    console.warn('[track] error:', err?.message ?? err)
  }
})
