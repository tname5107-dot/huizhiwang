import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import rateLimit from 'express-rate-limit'
import { pool } from '../db/pool.js'
import { JWT_SECRET, JWT_EXPIRES_IN } from '../config.js'
import { authenticate } from '../middleware/auth.js'

export const authRouter = Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: '请求过于频繁，请稍后再试' },
  standardHeaders: true,
  legacyHeaders: false,
})

authRouter.post('/register', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body
    if (!username || !password) {
      res.status(400).json({ error: '用户名和密码不能为空' })
      return
    }
    if (typeof username !== 'string' || typeof password !== 'string' || username.length < 2 || password.length < 4) {
      res.status(400).json({ error: '用户名至少2位，密码至少4位' })
      return
    }

    const existing = await pool.query('SELECT id FROM users WHERE username = $1', [username])
    if (existing.rows.length > 0) {
      res.status(409).json({ error: '用户名已存在' })
      return
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const { rows: [user] } = await pool.query(
      `INSERT INTO users (username, password_hash, role) VALUES ($1, $2, 'user')
       RETURNING id, username, avatar, bio, self_intro, good_at, role, created_at`,
      [username, passwordHash]
    )

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions)

    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    })

    res.json({
      user: {
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        bio: user.bio || '知识探索者',
        selfIntro: user.self_intro,
        goodAt: user.good_at || [],
        role: user.role,
      },
    })
  } catch (err) {
    console.error('Register error:', err)
    res.status(500).json({ error: '注册失败' })
  }
})

authRouter.post('/login', authLimiter, async (req, res) => {
  try {
    const { username, password } = req.body
    if (!username || !password) {
      res.status(400).json({ error: '用户名和密码不能为空' })
      return
    }

    const { rows: [user] } = await pool.query(
      'SELECT id, username, avatar, bio, self_intro, good_at, role, password_hash FROM users WHERE username = $1',
      [username]
    )

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json({ error: '用户名或密码错误' })
      return
    }

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions)

    res.cookie('token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    })

    res.json({
      user: {
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        bio: user.bio || '知识探索者',
        selfIntro: user.self_intro,
        goodAt: user.good_at || [],
        role: user.role,
      },
    })
  } catch (err) {
    console.error('Login error:', err)
    res.status(500).json({ error: '登录失败' })
  }
})

authRouter.get('/me', authenticate, async (req, res) => {
  try {
    const { rows: [user] } = await pool.query(
      'SELECT id, username, avatar, bio, self_intro, good_at, role FROM users WHERE id = $1',
      [req.user!.userId]
    )
    if (!user) {
      res.status(404).json({ error: '用户不存在' })
      return
    }
    res.json({
      id: user.id,
      username: user.username,
      avatar: user.avatar,
      bio: user.bio || '知识探索者',
      selfIntro: user.self_intro,
      goodAt: user.good_at || [],
      role: user.role,
    })
  } catch (err) {
    res.status(500).json({ error: '获取用户信息失败' })
  }
})

authRouter.post('/logout', (_req, res) => {
  res.clearCookie('token', { path: '/' })
  res.json({ ok: true })
})
