import { Router } from 'express'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'
import { sendVerificationEmail } from '../services/email.js'
import { verifyCode } from '../services/verificationCode.js'

export const settingsRouter = Router()

// All settings routes require authentication
settingsRouter.use(authenticate)

// PATCH /api/settings/profile
settingsRouter.patch('/profile', async (req, res) => {
  try {
    const { bio, selfIntro, goodAt, avatar, username } = req.body
    const sets: string[] = []
    const params: unknown[] = [req.user!.userId]

    if (bio !== undefined) { params.push(bio); sets.push(`bio = $${params.length}`) }
    if (selfIntro !== undefined) { params.push(selfIntro); sets.push(`self_intro = $${params.length}`) }
    if (goodAt !== undefined) { params.push(goodAt); sets.push(`good_at = $${params.length}`) }
    if (avatar !== undefined) { params.push(avatar); sets.push(`avatar = $${params.length}`) }
    if (username !== undefined) {
      const name = username as string
      if (typeof name !== 'string' || name.length < 2 || name.length > 50) {
        res.status(400).json({ error: '用户名需2-50个字符' })
        return
      }
      const dup = await pool.query('SELECT id FROM users WHERE username = $1 AND id != $2', [name, req.user!.userId])
      if (dup.rows.length > 0) {
        res.status(409).json({ error: '用户名已被使用' })
        return
      }
      params.push(name)
      sets.push(`username = $${params.length}`)
    }

    if (sets.length === 0) { res.status(400).json({ error: '没有要更新的字段' }); return }

    sets.push('updated_at = now()')
    const { rows: [updated] } = await pool.query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING id, username, avatar, bio, self_intro, good_at, role, email, email_verified, phone, country_code`,
      params
    )
    res.json({
      id: updated.id, username: updated.username, avatar: updated.avatar,
      bio: updated.bio || '', selfIntro: updated.self_intro,
      goodAt: updated.good_at || [], role: updated.role,
      email: updated.email, emailVerified: updated.email_verified,
      phone: updated.phone, countryCode: updated.country_code,
    })
  } catch (err) {
    console.error('PATCH /api/settings/profile error:', err)
    res.status(500).json({ error: '更新失败' })
  }
})

// PUT /api/settings/password
settingsRouter.put('/password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: '请提供当前密码和新密码' }); return
    }
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ error: '新密码至少8位' }); return
    }

    const { rows: [user] } = await pool.query(
      'SELECT password_hash FROM users WHERE id = $1', [req.user!.userId]
    )
    if (!user) { res.status(404).json({ error: '用户不存在' }); return }

    const valid = await bcrypt.compare(currentPassword, user.password_hash)
    if (!valid) { res.status(403).json({ error: '当前密码错误' }); return }

    const hash = await bcrypt.hash(newPassword, 10)
    await pool.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2',
      [hash, req.user!.userId])

    res.json({ ok: true })
  } catch (err) {
    console.error('PUT /api/settings/password error:', err)
    res.status(500).json({ error: '修改密码失败' })
  }
})

// PUT /api/settings/phone — bind or change phone number
settingsRouter.put('/phone', async (req, res) => {
  try {
    const { phone, countryCode, code } = req.body
    if (!phone || !countryCode || !code) {
      res.status(400).json({ error: '参数不完整' })
      return
    }
    if (typeof phone !== 'string' || !/^\d{5,15}$/.test(phone)) {
      res.status(400).json({ error: '手机号格式不正确' })
      return
    }

    const verified = verifyCode(phone, countryCode, code)
    if (verified !== true) {
      res.status(400).json({ error: verified })
      return
    }

    const existing = await pool.query(
      'SELECT id FROM users WHERE phone = $1 AND country_code = $2 AND id != $3',
      [phone, countryCode, req.user!.userId]
    )
    if (existing.rows.length > 0) {
      res.status(409).json({ error: '该手机号已被其他账号绑定' })
      return
    }

    await pool.query(
      'UPDATE users SET phone = $1, country_code = $2, updated_at = now() WHERE id = $3',
      [phone, countryCode, req.user!.userId]
    )

    res.json({ ok: true, phone, countryCode })
  } catch (err) {
    console.error('PUT /api/settings/phone error:', err)
    res.status(500).json({ error: '更换手机号失败' })
  }
})

// PUT /api/settings/email
settingsRouter.put('/email', async (req, res) => {
  try {
    const { email } = req.body
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      res.status(400).json({ error: '请提供有效的邮箱地址' }); return
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1 AND id != $2',
      [email, req.user!.userId])
    if (existing.rows.length > 0) {
      res.status(409).json({ error: '该邮箱已被使用' }); return
    }

    const token = crypto.randomBytes(32).toString('hex')
    await pool.query(
      'UPDATE users SET email = $1, email_verified = false, email_verify_token = $2, updated_at = now() WHERE id = $3',
      [email, token, req.user!.userId]
    )

    await sendVerificationEmail(email, token)

    res.json({ ok: true, email, emailVerified: false })
  } catch (err) {
    console.error('PUT /api/settings/email error:', err)
    res.status(500).json({ error: '绑定邮箱失败' })
  }
})

// POST /api/settings/email/verify — resend verification email
settingsRouter.post('/email/verify', async (req, res) => {
  try {
    const { rows: [user] } = await pool.query(
      'SELECT email, email_verified, email_verify_token FROM users WHERE id = $1',
      [req.user!.userId]
    )
    if (!user?.email) { res.status(400).json({ error: '请先绑定邮箱' }); return }
    if (user.email_verified) { res.status(400).json({ error: '邮箱已验证' }); return }

    const token = crypto.randomBytes(32).toString('hex')
    await pool.query('UPDATE users SET email_verify_token = $1 WHERE id = $2',
      [token, req.user!.userId])

    await sendVerificationEmail(user.email, token)

    res.json({ ok: true })
  } catch (err) {
    console.error('POST /api/settings/email/verify error:', err)
    res.status(500).json({ error: '发送失败' })
  }
})

// GET /api/settings/login-history
settingsRouter.get('/login-history', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT ip, user_agent AS "userAgent", created_at AS "createdAt" FROM login_history WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20',
      [req.user!.userId]
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/settings/login-history error:', err)
    res.status(500).json({ error: '获取登录历史失败' })
  }
})

// GET /api/settings/blocks — list blocked users
settingsRouter.get('/blocks', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.avatar, u.bio, b.created_at AS "blockedAt"
       FROM blocks b JOIN users u ON b.blocked_id = u.id
       WHERE b.blocker_id = $1 ORDER BY b.created_at DESC`,
      [req.user!.userId]
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/settings/blocks error:', err)
    res.status(500).json({ error: '获取屏蔽列表失败' })
  }
})

// GET /api/settings/mutes — list muted users
settingsRouter.get('/mutes', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.username, u.avatar, u.bio, m.created_at AS "mutedAt"
       FROM mutes m JOIN users u ON m.muted_id = u.id
       WHERE m.muter_id = $1 ORDER BY m.created_at DESC`,
      [req.user!.userId]
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/settings/mutes error:', err)
    res.status(500).json({ error: '获取静音列表失败' })
  }
})

// POST /api/settings/delete-account — soft-delete account
settingsRouter.post('/delete-account', async (req, res) => {
  try {
    const { password } = req.body
    if (!password) { res.status(400).json({ error: '请输入密码确认' }); return }

    const { rows: [user] } = await pool.query(
      'SELECT password_hash, deleted_at FROM users WHERE id = $1',
      [req.user!.userId]
    )
    if (!user) { res.status(404).json({ error: '用户不存在' }); return }
    if (user.deleted_at) { res.status(400).json({ error: '账号已注销' }); return }

    const valid = await bcrypt.compare(password, user.password_hash)
    if (!valid) { res.status(403).json({ error: '密码错误' }); return }

    await pool.query(
      `UPDATE users SET deleted_at = now(), deleted_reason = 'user_request',
        email = NULL, email_verified = false, email_verify_token = NULL,
        password_reset_token = NULL, password_reset_expires = NULL, updated_at = now()
       WHERE id = $1`,
      [req.user!.userId]
    )

    // Clear auth cookie
    res.clearCookie('token', { httpOnly: true, sameSite: 'lax', path: '/' })

    res.json({ ok: true })
  } catch (err) {
    console.error('POST /api/settings/delete-account error:', err)
    res.status(500).json({ error: '注销失败' })
  }
})
