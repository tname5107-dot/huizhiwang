import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'

// Global fetch override: auto-attach JWT token fallback + FormData handling
const originalFetch = window.fetch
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
    options = { ...(options || {}), headers }
  }

  return originalFetch(url, options)
}

async function start() {
  if (import.meta.env.DEV && !import.meta.env.VITE_USE_REAL_API) {
    const { worker } = await import('./mocks/browser')
    await worker.start({ onUnhandledRequest: 'bypass' })
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  )
}

start()
