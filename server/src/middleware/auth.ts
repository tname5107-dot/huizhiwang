import jwt from 'jsonwebtoken'
import type { Request, Response, NextFunction } from 'express'
import { JWT_SECRET } from '../config.js'

export interface JwtPayload {
  userId: string
  role: 'user' | 'admin'
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload
    }
  }
}

function extractToken(req: Request): string | null {
  // httpOnly cookie first (preferred)
  if (req.cookies?.token) return req.cookies.token
  // Fallback to Authorization header for backward compatibility
  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) return header.slice(7)
  return null
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const token = extractToken(req)
  if (!token) {
    res.status(401).json({ error: '未登录' })
    return
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET) as JwtPayload
    next()
  } catch {
    res.status(401).json({ error: '登录已过期，请重新登录' })
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractToken(req)
  if (token) {
    try {
      req.user = jwt.verify(token, JWT_SECRET) as JwtPayload
    } catch { /* ignore */ }
  }
  next()
}
