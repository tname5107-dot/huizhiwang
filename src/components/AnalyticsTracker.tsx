import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const VID_COOKIE = 'hz_vid'
const SID_KEY = 'hz_sid'
const SRC_KEY = 'hz_src'

function readCookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return m ? decodeURIComponent(m[1]) : null
}

function genId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  } catch { /* ignore */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

function getVisitorId(): string {
  let vid = readCookie(VID_COOKIE)
  if (!vid || !/^[a-zA-Z0-9_-]{8,64}$/.test(vid)) {
    vid = genId()
    document.cookie = `${VID_COOKIE}=${vid}; max-age=${60 * 60 * 24 * 365}; path=/; SameSite=Lax`
  }
  return vid
}

function getSessionId(): string {
  try {
    let sid = sessionStorage.getItem(SID_KEY)
    if (!sid || !/^[a-zA-Z0-9_-]{8,64}$/.test(sid)) {
      sid = genId()
      sessionStorage.setItem(SID_KEY, sid)
    }
    return sid
  } catch {
    return genId()
  }
}

/** 首次进入时的渠道标记：?utm_source=xxx 或 ?src=xxx，记住后每次上报都带上，便于按渠道统计 */
function resolveSource(): string | null {
  try {
    const params = new URLSearchParams(window.location.search)
    const fresh = params.get('utm_source') || params.get('src') || params.get('from')
    if (fresh && /^[\w\-. \u4e00-\u9fa5]{1,40}$/.test(fresh)) {
      localStorage.setItem(SRC_KEY, fresh.trim().toLowerCase())
    }
    return localStorage.getItem(SRC_KEY)
  } catch {
    return null
  }
}

function externalReferrerHost(): string | null {
  try {
    if (!document.referrer) return null
    const host = new URL(document.referrer).hostname.toLowerCase()
    return host && host !== window.location.hostname ? host : null
  } catch {
    return null
  }
}

export function AnalyticsTracker() {
  const location = useLocation()

  useEffect(() => {
    const path = location.pathname
    if (!path || path.startsWith('/admin') || path.startsWith('/api')) return

    const payload = {
      path,
      visitorId: getVisitorId(),
      sessionId: getSessionId(),
      source: resolveSource(),
      referrerHost: externalReferrerHost(),
    }

    const timer = window.setTimeout(() => {
      fetch('/api/track', {
        method: 'POST',
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {})
    }, 300)

    return () => window.clearTimeout(timer)
  }, [location.pathname])

  return null
}
