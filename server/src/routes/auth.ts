import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import rateLimit from 'express-rate-limit'
import { pool } from '../db/pool.js'
import { JWT_SECRET, JWT_ACCESS_EXPIRES_IN, JWT_REFRESH_EXPIRES_MS } from '../config.js'
import { authenticate } from '../middleware/auth.js'
import { sendPasswordResetEmail } from '../services/email.js'
import { sendCode, verifyCode } from '../services/verificationCode.js'
import { validate } from '../middleware/validate.js'
import { sendCodeSchema, setPasswordSchema, forgotPasswordSchema, resetPasswordSchema } from '../validators/auth.js'
import { generateCSRFToken, setCSRFCookie } from '../middleware/csrf.js'

function generateRefreshToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function setTokenCookies(res: any, accessToken: string, refreshToken: string) {
  res.cookie('token', accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 60 * 60 * 1000, // 1 hour
    path: '/',
  })
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: JWT_REFRESH_EXPIRES_MS,
    path: '/api/auth',
  })
}

async function issueTokens(res: any, userId: string, role: string) {
  const accessToken = jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: JWT_ACCESS_EXPIRES_IN } as jwt.SignOptions)
  const refreshToken = generateRefreshToken()
  const hash = hashToken(refreshToken)

  await pool.query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval \'30 days\')',
    [userId, hash]
  )

  setTokenCookies(res, accessToken, refreshToken)
  setCSRFCookie(res, generateCSRFToken())
}

export const authRouter = Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: '请求过于频繁，请稍后再试' },
  standardHeaders: true,
  legacyHeaders: false,
})

authRouter.post('/send-code', authLimiter, validate(sendCodeSchema), async (req, res) => {
  try {
    const { phone, countryCode } = req.body

    const result = sendCode(phone, countryCode)
    if ('error' in result) {
      res.status(429).json({ error: result.error })
      return
    }

    res.json({
      message: '验证码已发送',
      ...(process.env.NODE_ENV !== 'production' ? { code: result.code } : {}),
    })
  } catch (err) {
    console.error('Send code error:', err)
    res.status(500).json({ error: '发送失败' })
  }
})

authRouter.post('/register', authLimiter, async (req, res) => {
  try {
    const { phone, countryCode, code, username, password, email } = req.body

    // New flow: phone registration (SMS verification temporarily disabled — TODO)
    if (phone && countryCode) {
      if (typeof phone !== 'string' || !/^\d{5,15}$/.test(phone)) {
        res.status(400).json({ error: '手机号格式不正确' })
        return
      }

      // TODO: re-enable SMS verification when SMS service is integrated
      if (code) {
        const verified = verifyCode(phone, countryCode, code)
        if (verified !== true) {
          res.status(400).json({ error: verified })
          return
        }
      }

      const phoneExists = await pool.query(
        'SELECT id FROM users WHERE phone = $1 AND country_code = $2',
        [phone, countryCode]
      )
      if (phoneExists.rows.length > 0) {
        res.status(409).json({ error: '该手机号已注册' })
        return
      }

      const randomName = `用户${Math.floor(1000 + Math.random() * 9000)}`
      let finalName = randomName
      let attempts = 0
      while (attempts < 10) {
        const nameCheck = await pool.query('SELECT id FROM users WHERE username = $1', [finalName])
        if (nameCheck.rows.length === 0) break
        finalName = `用户${Math.floor(1000 + Math.random() * 9000)}`
        attempts++
      }

      const { rows: [user] } = await pool.query(
        `INSERT INTO users (phone, country_code, username, role)
         VALUES ($1, $2, $3, 'user')
         RETURNING id, username, phone, country_code, avatar, bio, self_intro, good_at, role, email, email_verified, password_hash`,
        [phone, countryCode, finalName]
      )

      await issueTokens(res, user.id, user.role)

      res.json({
        user: {
          id: user.id,
          username: user.username,
          avatar: user.avatar,
          bio: user.bio || '知识探索者',
          selfIntro: user.self_intro,
          goodAt: user.good_at || [],
          role: user.role,
          email: user.email,
          emailVerified: user.email_verified,
          phone: user.phone,
          countryCode: user.country_code,
        },
        needPassword: user.password_hash === null,
      })
      return
    }

    // Legacy flow (compat): username + password
    if (!username || !password) {
      res.status(400).json({ error: '请使用手机号注册或提供用户名和密码' })
      return
    }
    if (typeof username !== 'string' || typeof password !== 'string' || username.length < 2 || password.length < 8) {
      res.status(400).json({ error: '用户名至少2位，密码至少8位' })
      return
    }
    if (email && (typeof email !== 'string' || !email.includes('@'))) {
      res.status(400).json({ error: '邮箱格式不正确' })
      return
    }

    const existing = await pool.query('SELECT id FROM users WHERE username = $1', [username])
    if (existing.rows.length > 0) {
      res.status(409).json({ error: '用户名已存在' })
      return
    }

    if (email) {
      const emailExists = await pool.query('SELECT id FROM users WHERE email = $1', [email])
      if (emailExists.rows.length > 0) {
        res.status(409).json({ error: '该邮箱已被注册' })
        return
      }
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const { rows: [user] } = await pool.query(
      `INSERT INTO users (username, password_hash, role, email, email_verified) VALUES ($1, $2, 'user', $3, false)
       RETURNING id, username, avatar, bio, self_intro, good_at, role, email, email_verified, phone, country_code`,
      [username, passwordHash, email || null]
    )

    await issueTokens(res, user.id, user.role)

    res.json({
      user: {
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        bio: user.bio || '知识探索者',
        selfIntro: user.self_intro,
        goodAt: user.good_at || [],
        role: user.role,
        email: user.email,
        emailVerified: user.email_verified,
        phone: user.phone,
        countryCode: user.country_code,
      },
    })
  } catch (err) {
    console.error('Register error:', err)
    res.status(500).json({ error: '注册失败' })
  }
})

authRouter.post('/login', authLimiter, async (req, res) => {
  try {
    const { phone, countryCode, username, password } = req.body

    if (!password) {
      res.status(400).json({ error: '密码不能为空' })
      return
    }

    let user: any

    if (phone && countryCode) {
      const result = await pool.query(
        `SELECT id, username, phone, country_code, avatar, bio, self_intro, good_at, role,
                email, email_verified, password_hash
         FROM users WHERE phone = $1 AND country_code = $2 AND deleted_at IS NULL`,
        [phone, countryCode]
      )
      user = result.rows[0]
    } else if (username) {
      const result = await pool.query(
        `SELECT id, username, phone, country_code, avatar, bio, self_intro, good_at, role,
                email, email_verified, password_hash
         FROM users WHERE username = $1 AND deleted_at IS NULL`,
        [username]
      )
      user = result.rows[0]
    } else {
      res.status(400).json({ error: '请输入手机号或用户名' })
      return
    }

    if (!user || !user.password_hash || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json({ error: '账号或密码错误' })
      return
    }

    await issueTokens(res, user.id, user.role)

    // Record login history (fire-and-forget)
    const ip = req.ip || req.socket.remoteAddress || ''
    const ua = req.headers['user-agent'] || ''
    pool.query(
      'INSERT INTO login_history (user_id, ip, user_agent) VALUES ($1, $2, $3)',
      [user.id, ip, ua]
    ).catch(err => console.error('login_history insert error:', err))

    pool.query(
      'UPDATE users SET last_active_at = now() WHERE id = $1',
      [user.id]
    ).catch(err => console.error('last_active_at update error:', err))

    res.json({
      user: {
        id: user.id,
        username: user.username,
        avatar: user.avatar,
        bio: user.bio || '知识探索者',
        selfIntro: user.self_intro,
        goodAt: user.good_at || [],
        role: user.role,
        email: user.email,
        emailVerified: user.email_verified,
        phone: user.phone,
        countryCode: user.country_code,
      },
    })
  } catch (err) {
    console.error('Login error:', err)
    res.status(500).json({ error: '登录失败' })
  }
})

// GET /api/auth/csrf — provide initial CSRF token for SPAs
authRouter.get('/csrf', async (_req, res) => {
  if (!_req.cookies?.csrf_token) {
    setCSRFCookie(res, generateCSRFToken())
  }
  res.json({ ok: true })
})

authRouter.get('/me', authenticate, async (req, res) => {
  try {
    const { rows: [user] } = await pool.query(
      'SELECT id, username, phone, country_code, avatar, bio, self_intro, good_at, role, email, email_verified, password_hash FROM users WHERE id = $1 AND deleted_at IS NULL',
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
      email: user.email,
      emailVerified: user.email_verified,
      phone: user.phone,
      countryCode: user.country_code,
      needPassword: user.password_hash === null,
    })
  } catch (err) {
    res.status(500).json({ error: '获取用户信息失败' })
  }
})

// POST /api/auth/refresh — rotate refresh token + get new access token
authRouter.post('/refresh', async (req, res) => {
  try {
    const refreshToken = req.cookies?.refresh_token
    if (!refreshToken) {
      res.status(401).json({ error: '未登录' })
      return
    }

    const hash = hashToken(refreshToken)
    const { rows } = await pool.query(
      'SELECT id, user_id, expires_at FROM refresh_tokens WHERE token_hash = $1',
      [hash]
    )
    const record = rows[0]
    if (!record || new Date(record.expires_at) < new Date()) {
      if (record) {
        await pool.query('DELETE FROM refresh_tokens WHERE id = $1', [record.id])
      }
      res.clearCookie('token', { path: '/' })
      res.clearCookie('refresh_token', { path: '/api/auth' })
      res.status(401).json({ error: '登录已过期，请重新登录' })
      return
    }

    // Delete old token + get user info
    const [{ rows: [user] }] = await Promise.all([
      pool.query('SELECT id, role FROM users WHERE id = $1 AND deleted_at IS NULL', [record.user_id]),
      pool.query('DELETE FROM refresh_tokens WHERE id = $1', [record.id]),
    ])
    if (!user) {
      res.clearCookie('token', { path: '/' })
      res.clearCookie('refresh_token', { path: '/api/auth' })
      res.status(401).json({ error: '用户不存在' })
      return
    }

    await issueTokens(res, user.id, user.role)
    res.json({ ok: true })
  } catch (err) {
    console.error('Refresh token error:', err)
    res.status(500).json({ error: '刷新失败' })
  }
})

// POST /api/auth/set-password — first-time password setup or change (requires auth)
authRouter.post('/set-password', authenticate, validate(setPasswordSchema), async (req, res) => {
  try {
    const { password, currentPassword } = req.body

    const { rows: [user] } = await pool.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [req.user!.userId]
    )
    if (!user) { res.status(404).json({ error: '用户不存在' }); return }

    if (user.password_hash) {
      if (!currentPassword) {
        res.status(400).json({ error: '请输入当前密码' })
        return
      }
      const valid = await bcrypt.compare(currentPassword, user.password_hash)
      if (!valid) { res.status(403).json({ error: '当前密码错误' }); return }
    }

    const hash = await bcrypt.hash(password, 10)
    await pool.query(
      'UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2',
      [hash, req.user!.userId]
    )

    res.json({ ok: true })
  } catch (err) {
    console.error('Set password error:', err)
    res.status(500).json({ error: '设置密码失败' })
  }
})

authRouter.post('/forgot-password', validate(forgotPasswordSchema), async (req, res) => {
  try {
    const { email } = req.body

    const { rows: [user] } = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    )
    // Always return success to prevent email enumeration
    if (!user) { res.json({ ok: true, message: '如果该邮箱已注册，将收到重置邮件' }); return }

    const token = crypto.randomBytes(32).toString('hex')
    await pool.query(
      "UPDATE users SET password_reset_token = $1, password_reset_expires = now() + interval '1 hour' WHERE id = $2",
      [token, user.id]
    )

    await sendPasswordResetEmail(email, token)
    res.json({ ok: true, message: '如果该邮箱已注册，将收到重置邮件' })
  } catch (err) {
    console.error('Forgot password error:', err)
    res.status(500).json({ error: '操作失败' })
  }
})

authRouter.post('/reset-password', validate(resetPasswordSchema), async (req, res) => {
  try {
    const { token, password } = req.body

    const { rows: [user] } = await pool.query(
      'SELECT id FROM users WHERE password_reset_token = $1 AND password_reset_expires > now()',
      [token]
    )
    if (!user) { res.status(400).json({ error: '重置链接已过期，请重新申请' }); return }

    const hash = await bcrypt.hash(password, 10)
    await pool.query(
      'UPDATE users SET password_hash = $1, password_reset_token = NULL, password_reset_expires = NULL, updated_at = now() WHERE id = $2',
      [hash, user.id]
    )

    res.json({ ok: true })
  } catch (err) {
    console.error('Reset password error:', err)
    res.status(500).json({ error: '重置密码失败' })
  }
})

authRouter.post('/logout', async (req, res) => {
  const refreshToken = req.cookies?.refresh_token
  if (refreshToken) {
    const hash = hashToken(refreshToken)
    await pool.query('DELETE FROM refresh_tokens WHERE token_hash = $1', [hash]).catch(() => {})
  }
  res.clearCookie('token', { path: '/' })
  res.clearCookie('refresh_token', { path: '/api/auth' })
  res.json({ ok: true })
})
