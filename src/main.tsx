import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { useAuthStore } from './store/authStore'

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// Global fetch override: auto-attach JWT header + CSRF token + refresh on 401 + FormData handling
const originalFetch = window.fetch
let refreshing = false
let refreshPromise: Promise<boolean> | null = null

async function tryRefresh(): Promise<boolean> {
  if (refreshing && refreshPromise) return refreshPromise
  refreshing = true
  refreshPromise = originalFetch('/api/auth/refresh', { method: 'POST' }).then(res => {
    refreshing = false
    refreshPromise = null
    return res.ok
  }).catch(() => {
    refreshing = false
    refreshPromise = null
    return false
  })
  return refreshPromise
}

window.fetch = function (url: RequestInfo | URL, options?: RequestInit) {
  const urlStr = typeof url === 'string' ? url : url instanceof URL ? url.toString() : url.url
  const token = localStorage.getItem('token')

  // Collect existing headers
  const existingHeaders: Record<string, string> = {}
  if (options?.headers) {
    if (options.headers instanceof Headers) {
      options.headers.forEach((value, key) => { existingHeaders[key] = value })
    } else if (Array.isArray(options.headers)) {
      options.headers.forEach(([k, v]) => { existingHeaders[k] = v })
    } else {
      Object.assign(existingHeaders, options.headers)
    }
  }

  // Only add Content-Type + legacy Auth header for /api requests
  if (urlStr.startsWith('/api/')) {
    const isFormData = options?.body instanceof FormData
    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...existingHeaders,
    }
    // Legacy fallback: if token in localStorage, still send it (during migration)
    if (token) headers.Authorization = `Bearer ${token}`
    // CSRF token for state-changing requests
    const method = (options?.method || 'GET').toUpperCase()
    if (!SAFE_METHODS.has(method)) {
      const csrfToken = getCookie('csrf_token')
      if (csrfToken) {
        headers['X-CSRF-Token'] = csrfToken
      }
    }
    options = { ...(options || {}), headers }
  }

  const isApiCall = urlStr.startsWith('/api/')
  const isAuthRefresh = urlStr === '/api/auth/refresh'

  return originalFetch(url, options).then(async res => {
    if (res.status === 401 && isApiCall && !isAuthRefresh && !urlStr.includes('/api/auth/')) {
      const refreshed = await tryRefresh()
      if (refreshed) {
        // Retry the original request with fresh cookies
        return originalFetch(url, options)
      }
      useAuthStore.getState().logout()
      window.dispatchEvent(new CustomEvent('auth:expired'))
    }
    return res
  })
}

async function start() {
  if (import.meta.env.DEV && !import.meta.env.VITE_USE_REAL_API) {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledRequest: 'bypass' })
  }

  // Prefetch CSRF token from server (fire-and-forget, won't block rendering)
  fetch('/api/auth/csrf').catch(() => {})

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  )
}

start()
