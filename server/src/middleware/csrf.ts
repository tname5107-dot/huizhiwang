import crypto from 'crypto'
import type { Request, Response, NextFunction } from 'express'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function generateCSRFToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

export function setCSRFCookie(res: Response, token: string) {
  res.cookie('csrf_token', token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  })
}

export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  // Skip CSRF checks in test environment
  if (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true') {
    next()
    return
  }

  if (SAFE_METHODS.has(req.method)) {
    next()
    return
  }

  const cookieToken = req.cookies?.csrf_token
  const headerToken =
    (req.headers['x-csrf-token'] as string) ||
    (req.headers['x-xsrf-token'] as string)

  if (!cookieToken || !headerToken) {
    res.status(403).json({ error: 'CSRF 验证失败：缺少令牌' })
    return
  }

  // Constant-time comparison
  if (cookieToken.length !== headerToken.length) {
    res.status(403).json({ error: 'CSRF 验证失败：令牌不匹配' })
    return
  }
  const valid = crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))
  if (!valid) {
    res.status(403).json({ error: 'CSRF 验证失败：令牌不匹配' })
    return
  }

  next()
}
