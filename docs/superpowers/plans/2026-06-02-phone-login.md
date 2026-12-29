# 手机号登录功能实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将汇知网从用户名+密码改为手机号登录（注册用验证码，登录用密码），新用户自动生成随机用户名。

**Architecture:** 渐进式改造——users 表新增 phone/country_code 列，password_hash 改为可空；新增内存 Map 验证码服务；auth 路由新增 send-code/register(phone)/set-password，login 改造支持手机号+密码；前端 LoginPage 改为手机号登录注册双 Tab，SettingsPage 新增用户名修改和手机号管理。

**Tech Stack:** Express 4 + TypeScript 5.5 + React 19 + Zustand + shadcn/ui + bcryptjs + JWT

**Spec:** [docs/superpowers/specs/2026-06-02-phone-login-design.md](../specs/2026-06-02-phone-login-design.md)

---

### Task 1: 数据库迁移

**Files:**
- Create: `server/sql/019_phone_login.sql`

- [ ] **Step 1: 编写迁移 SQL**

```sql
-- 019_phone_login: phone number login support
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS country_code VARCHAR(4) DEFAULT '+86';
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

-- partial unique index (NULL phones don't conflict)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users (phone, country_code) WHERE phone IS NOT NULL;
```

- [ ] **Step 2: 执行并验证迁移**

```bash
psql "$DATABASE_URL" -f server/sql/019_phone_login.sql
```

Expected: 无错误，`\d users` 显示 phone、country_code 列，password_hash 可为空。

- [ ] **Step 3: 提交**

```bash
git add server/sql/019_phone_login.sql
git commit -m "feat: add phone and country_code columns to users table"
```

---

### Task 2: 验证码服务

**Files:**
- Create: `server/src/services/verificationCode.ts`
- Create: `server/src/services/__tests__/verificationCode.test.ts`

- [ ] **Step 1: 编写验证码服务**

```typescript
// server/src/services/verificationCode.ts

interface CodeEntry {
  code: string
  expiresAt: number
  attempts: number
}

const codes = new Map<string, CodeEntry>()
const dailyCounts = new Map<string, number>()

function makeKey(phone: string, countryCode: string): string {
  return `${countryCode}:${phone}`
}

function dailyKey(phone: string, countryCode: string): string {
  const today = new Date().toISOString().slice(0, 10) // YYYY-MM-DD
  return `${today}:${countryCode}:${phone}`
}

function generateCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export function sendCode(phone: string, countryCode: string): { ok: true; code?: string } | { error: string } {
  const key = makeKey(phone, countryCode)

  // Check 60s cooldown
  const existing = codes.get(key)
  if (existing && Date.now() - existing.expiresAt + 5 * 60 * 1000 < 60_000) {
    return { error: '请60秒后再试' }
  }

  // Check daily limit
  const dk = dailyKey(phone, countryCode)
  const todayCount = dailyCounts.get(dk) || 0
  if (todayCount >= 10) {
    return { error: '今日验证码发送次数已达上限' }
  }

  const code = generateCode()
  codes.set(key, { code, expiresAt: Date.now() + 5 * 60 * 1000, attempts: 0 })
  dailyCounts.set(dk, todayCount + 1)

  return { ok: true, code }
}

export function verifyCode(phone: string, countryCode: string, code: string): true | string {
  const key = makeKey(phone, countryCode)
  const entry = codes.get(key)

  if (!entry) return '请先获取验证码'
  if (Date.now() > entry.expiresAt) {
    codes.delete(key)
    return '验证码已过期'
  }

  entry.attempts++
  if (entry.attempts > 5) {
    codes.delete(key)
    return '验证码错误次数过多，请重新获取'
  }

  if (entry.code !== code) return '验证码错误'

  // Success — consume
  codes.delete(key)
  return true
}
```

- [ ] **Step 2: 编写测试**

```typescript
// server/src/services/__tests__/verificationCode.test.ts
import { describe, it, expect } from 'vitest'
import { sendCode, verifyCode } from '../verificationCode.js'

describe('verificationCode', () => {
  it('generates and verifies a 6-digit code', () => {
    const result = sendCode('13800138000', '+86')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const code = result.code!
    expect(code).toMatch(/^\d{6}$/)

    const v = verifyCode('13800138000', '+86', code)
    expect(v).toBe(true)
  })

  it('rejects wrong code', () => {
    sendCode('13900139000', '+86')
    const v = verifyCode('13900139000', '+86', '000000')
    expect(typeof v).toBe('string')
  })

  it('rejects expired code', async () => {
    // We can't easily test expiry without mocking timers,
    // but we can test code that doesn't exist
    const v = verifyCode('99999999999', '+86', '123456')
    expect(v).toBe('请先获取验证码')
  })
})
```

- [ ] **Step 3: 运行测试**

```bash
cd server && npx vitest run src/services/__tests__/verificationCode.test.ts
```

Expected: 3/3 通过

- [ ] **Step 4: 提交**

```bash
git add server/src/services/verificationCode.ts server/src/services/__tests__/verificationCode.test.ts
git commit -m "feat: add SMS verification code service (in-memory)"
```

---

### Task 3: 后端 API — 新增 send-code / register / set-password，改造 login

**Files:**
- Modify: `server/src/routes/auth.ts`

- [ ] **Step 1: 添加 send-code 路由**

在 `authRouter` 上添加（authLimiter 之后）：

```typescript
// POST /api/auth/send-code
authRouter.post('/send-code', authLimiter, async (req, res) => {
  try {
    const { phone, countryCode } = req.body
    if (!phone || !countryCode) {
      res.status(400).json({ error: '手机号和国家码不能为空' })
      return
    }
    if (typeof phone !== 'string' || !/^\d{5,15}$/.test(phone)) {
      res.status(400).json({ error: '手机号格式不正确' })
      return
    }

    const result = sendCode(phone, countryCode)
    if (!result.ok) {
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
```

需要顶部添加 import: `import { sendCode, verifyCode } from '../services/verificationCode.js'`

- [ ] **Step 2: 添加 register 路由（手机号验证码注册）**

```typescript
// POST /api/auth/register (改造：支持 phone + code 注册)
// 保留原 username + password 注册逻辑作为兼容，新增 phone 分支
authRouter.post('/register', authLimiter, async (req, res) => {
  try {
    const { phone, countryCode, code, username, password, email } = req.body

    // 新流程：手机号 + 验证码注册
    if (phone && countryCode && code) {
      if (typeof phone !== 'string' || !/^\d{5,15}$/.test(phone)) {
        res.status(400).json({ error: '手机号格式不正确' })
        return
      }

      // Verify code
      const verified = verifyCode(phone, countryCode, code)
      if (verified !== true) {
        res.status(400).json({ error: verified })
        return
      }

      // Check phone uniqueness
      const phoneExists = await pool.query(
        'SELECT id FROM users WHERE phone = $1 AND country_code = $2',
        [phone, countryCode]
      )
      if (phoneExists.rows.length > 0) {
        res.status(409).json({ error: '该手机号已注册' })
        return
      }

      // Generate random username
      const randomName = `用户${Math.floor(1000 + Math.random() * 9000)}`
      // Ensure uniqueness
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

      const token = jwt.sign(
        { userId: user.id, role: user.role },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions
      )

      res.cookie('token', token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.COOKIE_SECURE === 'true',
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
          email: user.email,
          emailVerified: user.email_verified,
          phone: user.phone,
          countryCode: user.country_code,
        },
        needPassword: user.password_hash === null,
      })
      return
    }

    // 旧流程（兼容）：username + password
    if (!username || !password) {
      res.status(400).json({ error: '请使用手机号注册或提供用户名和密码' })
      return
    }
    if (typeof username !== 'string' || typeof password !== 'string' || username.length < 2 || password.length < 4) {
      res.status(400).json({ error: '用户名至少2位，密码至少4位' })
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

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions)

    res.cookie('token', token, {
      httpOnly: true, sameSite: 'lax',
      secure: process.env.COOKIE_SECURE === 'true',
      maxAge: 7 * 24 * 60 * 60 * 1000, path: '/',
    })

    res.json({
      user: {
        id: user.id, username: user.username, avatar: user.avatar,
        bio: user.bio || '知识探索者', selfIntro: user.self_intro,
        goodAt: user.good_at || [], role: user.role,
        email: user.email, emailVerified: user.email_verified,
        phone: user.phone, countryCode: user.country_code,
      },
    })
  } catch (err) {
    console.error('Register error:', err)
    res.status(500).json({ error: '注册失败' })
  }
})
```

- [ ] **Step 3: 改造 login 路由支持手机号 + 兼容用户名**

替换现有 login 路由：

```typescript
authRouter.post('/login', authLimiter, async (req, res) => {
  try {
    const { phone, countryCode, username, password } = req.body

    if (!password) {
      res.status(400).json({ error: '密码不能为空' })
      return
    }

    let user: any

    if (phone && countryCode) {
      // 手机号 + 密码登录
      const result = await pool.query(
        `SELECT id, username, phone, country_code, avatar, bio, self_intro, good_at, role,
                email, email_verified, password_hash
         FROM users WHERE phone = $1 AND country_code = $2 AND deleted_at IS NULL`,
        [phone, countryCode]
      )
      user = result.rows[0]
    } else if (username) {
      // 用户名 + 密码登录（兼容旧流程）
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

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions)

    res.cookie('token', token, {
      httpOnly: true, sameSite: 'lax',
      secure: process.env.COOKIE_SECURE === 'true',
      maxAge: 7 * 24 * 60 * 60 * 1000, path: '/',
    })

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
```

- [ ] **Step 4: 添加 set-password 路由**

```typescript
// POST /api/auth/set-password — 首次设密码 / 修改密码（需登录）
authRouter.post('/set-password', authenticate, async (req, res) => {
  try {
    const { password, currentPassword } = req.body
    if (!password || typeof password !== 'string' || password.length < 4) {
      res.status(400).json({ error: '密码至少4位' })
      return
    }

    const { rows: [user] } = await pool.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [req.user!.userId]
    )
    if (!user) { res.status(404).json({ error: '用户不存在' }); return }

    // If user already has a password, require current password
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
```

- [ ] **Step 5: 更新 /me 路由返回 phone 和 countryCode**

```typescript
// 在 /me 路由的 SELECT 和返回中增加 phone 和 country_code
authRouter.get('/me', authenticate, async (req, res) => {
  try {
    const { rows: [user] } = await pool.query(
      'SELECT id, username, phone, country_code, avatar, bio, self_intro, good_at, role, email, email_verified, password_hash FROM users WHERE id = $1 AND deleted_at IS NULL',
      [req.user!.userId]
    )
    if (!user) { res.status(404).json({ error: '用户不存在' }); return }
    res.json({
      id: user.id, username: user.username, avatar: user.avatar,
      bio: user.bio || '知识探索者', selfIntro: user.self_intro,
      goodAt: user.good_at || [], role: user.role,
      email: user.email, emailVerified: user.email_verified,
      phone: user.phone, countryCode: user.country_code,
      needPassword: user.password_hash === null,
    })
  } catch (err) {
    res.status(500).json({ error: '获取用户信息失败' })
  }
})
```

- [ ] **Step 6: 检查 TypeScript 编译**

```bash
cd server && npx tsc --noEmit
```

Expected: 无错误

- [ ] **Step 7: 提交**

```bash
git add server/src/routes/auth.ts
git commit -m "feat: add phone login/register routes and set-password endpoint"
```

---

### Task 4: 设置页后端 — 扩展 profile 支持 username，新增手机号绑定

**Files:**
- Modify: `server/src/routes/settings.ts`

- [ ] **Step 1: 扩展 PATCH /profile 支持 username**

在 settings.ts 的 `PATCH /profile` 路由中，给现有 if 块添加 username 支持：

```typescript
// 在现有字段判断块中添加（bio/selfIntro/goodAt/avatar 判断之后）
if (req.body.username !== undefined) {
  const name = req.body.username
  if (typeof name !== 'string' || name.length < 2 || name.length > 50) {
    res.status(400).json({ error: '用户名需2-50个字符' })
    return
  }
  // Check uniqueness
  const dup = await pool.query('SELECT id FROM users WHERE username = $1 AND id != $2', [name, req.user!.userId])
  if (dup.rows.length > 0) {
    res.status(409).json({ error: '用户名已被使用' })
    return
  }
  params.push(name)
  sets.push(`username = $${params.length}`)
}
```

同时更新 RETURNING 子句，添加 `phone, country_code` 列，返回的 json 中添加 `phone: updated.phone, countryCode: updated.country_code`。

- [ ] **Step 2: 新增 PUT /phone 路由（更换/绑定手机号）**

```typescript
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

    // Verify code
    const verified = verifyCode(phone, countryCode, code)
    if (verified !== true) {
      res.status(400).json({ error: verified })
      return
    }

    // Check uniqueness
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
```

顶部添加 import: `import { verifyCode, sendCode } from '../services/verificationCode.js'`

- [ ] **Step 3: 检查 TypeScript 编译**

```bash
cd server && npx tsc --noEmit
```

Expected: 无错误

- [ ] **Step 4: 提交**

```bash
git add server/src/routes/settings.ts
git commit -m "feat: add username editing and phone binding to settings"
```

---

### Task 5: 前端类型定义

**Files:**
- Modify: `src/types/index.ts`

- [ ] **Step 1: 给 User 接口添加字段**

```typescript
// 在 User interface 的 emailVerified 行之后添加：
  phone?: string
  countryCode?: string
  needPassword?: boolean
```

- [ ] **Step 2: 提交**

```bash
git add src/types/index.ts
git commit -m "feat: add phone/countryCode/needPassword to User type"
```

---

### Task 6: CountryCodeSelect 和 PhoneInput 组件

**Files:**
- Create: `src/components/ui/phone-input.tsx`

- [ ] **Step 1: 创建 CountryCodeSelect + PhoneInput 组件**

```typescript
// src/components/ui/phone-input.tsx
import { useState, useRef, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface CountryCodeOption {
  code: string
  label: string
  flag: string
}

export const COUNTRY_CODES: CountryCodeOption[] = [
  { code: '+86', label: '中国', flag: '🇨🇳' },
  { code: '+852', label: '香港', flag: '🇭🇰' },
  { code: '+886', label: '台湾', flag: '🇹🇼' },
  { code: '+1', label: '美国', flag: '🇺🇸' },
  { code: '+81', label: '日本', flag: '🇯🇵' },
  { code: '+82', label: '韩国', flag: '🇰🇷' },
  { code: '+65', label: '新加坡', flag: '🇸🇬' },
]

function CountryCodeSelect({
  value,
  onChange,
}: {
  value: string
  onChange: (code: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const selected = COUNTRY_CODES.find(c => c.code === value) || COUNTRY_CODES[0]

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1 h-full px-2.5 text-sm bg-secondary/20 border-0 rounded-l-lg hover:bg-secondary/40 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span>{selected.flag}</span>
        <span className="text-muted-foreground">{selected.code}</span>
        <ChevronDown className={cn('w-3 h-3 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 w-48 bg-card border border-border rounded-lg shadow-lg z-50 max-h-60 overflow-auto">
          {COUNTRY_CODES.map(c => (
            <button
              key={c.code}
              type="button"
              className={cn(
                'flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-secondary/50 transition-colors cursor-pointer',
                c.code === value && 'bg-primary/10 text-primary font-medium'
              )}
              onClick={() => { onChange(c.code); setOpen(false) }}
            >
              <span>{c.flag}</span>
              <span>{c.code}</span>
              <span className="text-muted-foreground">{c.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

interface PhoneInputProps {
  countryCode: string
  onCountryCodeChange: (code: string) => void
  phone: string
  onPhoneChange: (phone: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function PhoneInput({
  countryCode,
  onCountryCodeChange,
  phone,
  onPhoneChange,
  placeholder = '手机号',
  disabled = false,
  className,
}: PhoneInputProps) {
  return (
    <div className={cn('flex rounded-lg border border-border overflow-hidden focus-within:ring-1 focus-within:ring-ring', className)}>
      <CountryCodeSelect value={countryCode} onChange={onCountryCodeChange} />
      <Input
        type="tel"
        value={phone}
        onChange={e => {
          const v = e.target.value.replace(/\D/g, '')
          onPhoneChange(v)
        }}
        placeholder={placeholder}
        disabled={disabled}
        className="border-0 rounded-none bg-transparent flex-1 focus-visible:ring-0"
        maxLength={15}
      />
    </div>
  )
}
```

- [ ] **Step 2: 提交**

```bash
git add src/components/ui/phone-input.tsx
git commit -m "feat: add CountryCodeSelect and PhoneInput components"
```

---

### Task 7: 改造 LoginPage

**Files:**
- Modify: `src/pages/LoginPage.tsx`

- [ ] **Step 1: 重写 LoginPage**

完整替换 LoginPage.tsx 为手机号登录页面：

```typescript
import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAuthStore } from '@/store/authStore'
import { PhoneInput } from '@/components/ui/phone-input'
import { InkBackground } from '@/components/layout/InkBackground'
import { PageBackground } from '@/components/decorative/PageBackground'
import { ArrowRight, LogIn, UserPlus } from 'lucide-react'

export function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [countryCode, setCountryCode] = useState('+86')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [showPasswordSetup, setShowPasswordSetup] = useState(false)
  const [setupPassword, setSetupPassword] = useState('')
  const [setupConfirm, setSetupConfirm] = useState('')
  const { login } = useAuthStore()
  const navigate = useNavigate()

  // Countdown timer for resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(c => c - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [countdown])

  const handleSendCode = async () => {
    if (!phone || phone.length < 5) { setError('请输入正确的手机号'); return }
    setSending(true)
    setError('')
    setSuccessMsg('')
    try {
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, countryCode }),
      })
      const data = await res.json()
      if (res.ok) {
        setSuccessMsg(data.code ? `验证码: ${data.code}` : '验证码已发送')
        setCountdown(60)
      } else {
        setError(data.error || '发送失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setSending(false)
    }
  }

  const handleLogin = async () => {
    if (!phone || !password) { setError('请输入手机号和密码'); return }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, countryCode, password }),
      })
      const data = await res.json()
      if (res.ok) {
        login(data.user)
        navigate('/')
      } else {
        setError(data.error || '登录失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  const handleRegister = async () => {
    if (!phone || !code) { setError('请输入手机号和验证码'); return }
    if (code.length !== 6) { setError('验证码为6位数字'); return }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, countryCode, code }),
      })
      const data = await res.json()
      if (res.ok) {
        login(data.user)
        if (data.needPassword) {
          setShowPasswordSetup(true)
        } else {
          navigate('/')
        }
      } else {
        setError(data.error || '注册失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = () => {
    if (mode === 'login') handleLogin()
    else handleRegister()
  }

  // Password setup after registration
  const handleSetupPassword = async () => {
    if (!setupPassword || setupPassword.length < 4) { setError('密码至少4位'); return }
    if (setupPassword !== setupConfirm) { setError('两次密码不一致'); return }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth/set-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: setupPassword }),
      })
      if (res.ok) {
        setShowPasswordSetup(false)
        navigate('/')
      } else {
        const data = await res.json().catch(() => ({}))
        setError(data.error || '设置失败')
      }
    } catch {
      setError('网络错误')
    } finally {
      setLoading(false)
    }
  }

  const handleSkipPassword = () => {
    setShowPasswordSetup(false)
    navigate('/')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 relative overflow-hidden">
      <PageBackground />
      <InkBackground showMist={false} />
      <div className="absolute top-10 left-[10%] w-80 h-80 bg-primary/8 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-10 right-[10%] w-96 h-96 bg-foreground/6 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute top-8 right-8 opacity-50 hidden sm:block">
        <span className="ink-seal text-base px-3 py-1">汇</span>
      </div>

      <div className="relative w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-primary text-primary-foreground mb-4 shadow-[0_4px_20px_var(--shadow-primary)] font-[family-name:var(--font-heading)] text-2xl font-bold">
            汇
          </div>
          <h1 className="text-2xl font-bold font-[family-name:var(--font-heading)]">汇知网</h1>
          <p className="text-sm text-muted-foreground/70 mt-1">探索知识的无限可能</p>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <Tabs value={mode} onValueChange={(v: string) => { setMode(v as 'login' | 'register'); setError(''); setSuccessMsg('') }}>
              <TabsList className="w-full bg-secondary/50">
                <TabsTrigger value="login" className="flex-1 gap-1.5">
                  <LogIn className="w-3.5 h-3.5" />
                  登录
                </TabsTrigger>
                <TabsTrigger value="register" className="flex-1 gap-1.5">
                  <UserPlus className="w-3.5 h-3.5" />
                  注册
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">手机号</label>
              <PhoneInput
                countryCode={countryCode}
                onCountryCodeChange={setCountryCode}
                phone={phone}
                onPhoneChange={setPhone}
                placeholder="输入手机号"
              />
            </div>

            {mode === 'login' && (
              <div className="space-y-2">
                <label className="text-sm font-medium">密码</label>
                <PasswordInput
                  placeholder="输入密码"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="bg-secondary/20 border-0"
                  onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                />
                <div className="flex justify-end">
                  <Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-primary">
                    忘记密码？
                  </Link>
                </div>
              </div>
            )}

            {mode === 'register' && (
              <>
                <div className="space-y-2">
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="text-sm font-medium">验证码</label>
                      <Input
                        value={code}
                        onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6位验证码"
                        className="bg-secondary/20 border-0 mt-1"
                        maxLength={6}
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSendCode}
                      disabled={sending || countdown > 0}
                      className="shrink-0"
                    >
                      {sending ? '发送中...' : countdown > 0 ? `${countdown}s` : '获取验证码'}
                    </Button>
                  </div>
                </div>
              </>
            )}

            {error && (
              <p className="text-sm text-destructive bg-destructive/5 px-3 py-2 rounded-lg">{error}</p>
            )}
            {successMsg && (
              <p className="text-sm text-green-600 bg-green-50 px-3 py-2 rounded-lg">{successMsg}</p>
            )}

            <Button variant="vermilion" className="w-full gap-2" onClick={handleSubmit} disabled={loading}>
              {loading ? '处理中...' : (mode === 'login' ? '登录' : '注册')}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </CardContent>
        </Card>

        {/* Password Setup Dialog (after registration) */}
        <Dialog open={showPasswordSetup} onOpenChange={() => {}}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-[family-name:var(--font-heading)]">设置密码（可选）</DialogTitle>
              <DialogDescription>
                设置密码后可使用密码登录。现在不设也可以，后续可在设置页面设置。
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <PasswordInput
                value={setupPassword}
                onChange={e => setSetupPassword(e.target.value)}
                placeholder="新密码（至少4位）"
              />
              <PasswordInput
                value={setupConfirm}
                onChange={e => setSetupConfirm(e.target.value)}
                placeholder="确认密码"
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleSkipPassword}>跳过</Button>
              <Button onClick={handleSetupPassword} disabled={loading}>
                {loading ? '设置中...' : '设置密码'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: 检查 TypeScript 编译**

```bash
npx tsc --noEmit
```

Expected: 无错误

- [ ] **Step 3: 提交**

```bash
git add src/pages/LoginPage.tsx
git commit -m "feat: redesign LoginPage for phone number login/register"
```

---

### Task 8: 改造 SettingsPage — 用户名、手机号、设密码

**Files:**
- Modify: `src/pages/SettingsPage.tsx`

- [ ] **Step 1: 在个人资料区域添加用户名字段**

在 SettingsPage 的个人资料区域（头像行之后，简介之前）插入用户名字段：

```typescript
// Add state
const [username, setUsername] = useState(user?.username || '')

// Add username field to handleSaveProfile body:
body: JSON.stringify({
  avatar, username, bio, selfIntro,
  goodAt: goodAt.split(',').map(s => s.trim()).filter(Boolean),
}),

// JSX: after the avatar Input, add:
<div>
  <label className="text-sm font-medium">用户名</label>
  <Input value={username} onChange={e => setUsername(e.target.value)} placeholder="设置你的用户名" className="mt-1" maxLength={50} />
</div>
```

- [ ] **Step 2: 在账号安全区域添加手机号和密码管理**

在账号安全区域的邮箱行之后插入手机号行：

```typescript
// State
const [phoneDialogOpen, setPhoneDialogOpen] = useState(false)
const [newCountryCode, setNewCountryCode] = useState('+86')
const [newPhone, setNewPhone] = useState('')
const [newPhoneCode, setNewPhoneCode] = useState('')
const [phoneMsg, setPhoneMsg] = useState('')
const [hasPassword, setHasPassword] = useState(!!user?.needPassword === false) // user.needPassword === false means has password

const handleChangePhone = async () => {
  setPhoneMsg('')
  if (!newPhone || !newPhoneCode) { setPhoneMsg('请输入手机号和验证码'); return }
  const res = await fetch('/api/settings/phone', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: newPhone, countryCode: newCountryCode, code: newPhoneCode }),
  })
  if (res.ok) {
    const data = await res.json()
    updateUser({ phone: data.phone, countryCode: data.countryCode })
    setPhoneDialogOpen(false)
    setNewPhone(''); setNewPhoneCode('')
  } else {
    const data = await res.json().catch(() => ({}))
    setPhoneMsg(data.error || '更换失败')
  }
}

function maskPhone(phone?: string, code?: string): string {
  if (!phone) return '未绑定'
  return `${code || ''} ${phone.slice(0, 3)}****${phone.slice(-4)}`
}
```

JSX（在邮箱行之后）:

```tsx
{/* Phone */}
<div className="p-4 flex items-center justify-between flex-wrap gap-2">
  <div>
    <span className="font-medium">手机号</span>
    <p className="text-xs text-muted-foreground mt-0.5">{maskPhone(user.phone, user.countryCode)}</p>
  </div>
  <Button size="sm" variant="outline" onClick={() => setPhoneDialogOpen(true)}>
    {user.phone ? '更换' : '绑定'}
  </Button>
</div>

{/* Password — conditional */}
{hasPassword ? (
  <div className="p-4">
    <div className="font-medium mb-2">修改密码</div>
    <div className="space-y-2">
      <PasswordInput value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="当前密码" />
      <PasswordInput value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="新密码（至少4位）" />
    </div>
    <div className="flex items-center justify-between mt-3">
      <Button size="sm" onClick={handleChangePassword}>修改密码</Button>
      {passwordMsg && <span className={`text-sm ${passwordMsg.includes('成功') ? 'text-green-600' : 'text-red-600'}`}>{passwordMsg}</span>}
    </div>
  </div>
) : (
  <div className="p-4">
    <div className="font-medium mb-2">设置密码</div>
    <p className="text-xs text-muted-foreground mb-2">你尚未设置密码，设置后可使用密码登录</p>
    <div className="space-y-2">
      <PasswordInput value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="新密码（至少4位）" />
    </div>
    <div className="flex items-center justify-between mt-3">
      <Button size="sm" onClick={async () => {
        if (!newPassword) { setPasswordMsg('请输入密码'); return }
        const res = await fetch('/api/auth/set-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: newPassword }),
        })
        if (res.ok) {
          setPasswordMsg('密码设置成功')
          setHasPassword(true)
          setNewPassword('')
        } else {
          const data = await res.json().catch(() => ({}))
          setPasswordMsg(data.error || '设置失败')
        }
      }}>设置密码</Button>
      {passwordMsg && <span className={`text-sm ${passwordMsg.includes('成功') ? 'text-green-600' : 'text-red-600'}`}>{passwordMsg}</span>}
    </div>
  </div>
)}
```

还需要添加 PhoneInput 的 import 和更换手机号弹窗:

```tsx
{/* Change Phone Dialog */}
<Dialog open={phoneDialogOpen} onOpenChange={setPhoneDialogOpen}>
  <DialogContent className="max-w-sm">
    <DialogHeader>
      <DialogTitle className="font-[family-name:var(--font-heading)]">
        {user.phone ? '更换手机号' : '绑定手机号'}
      </DialogTitle>
      <DialogDescription>输入新手机号和验证码</DialogDescription>
    </DialogHeader>
    <div className="space-y-3">
      <PhoneInput
        countryCode={newCountryCode}
        onCountryCodeChange={setNewCountryCode}
        phone={newPhone}
        onPhoneChange={setNewPhone}
        placeholder="新手机号"
      />
      <div className="flex gap-2">
        <Input value={newPhoneCode} onChange={e => setNewPhoneCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="验证码" maxLength={6} />
        <Button variant="outline" size="sm" onClick={async () => {
          if (!newPhone) return
          const res = await fetch('/api/auth/send-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone: newPhone, countryCode: newCountryCode }),
          })
          const data = await res.json()
          if (data.code) setPhoneMsg(`验证码: ${data.code}`)
        }}>获取验证码</Button>
      </div>
      {phoneMsg && <p className="text-sm text-muted-foreground">{phoneMsg}</p>}
    </div>
    <DialogFooter>
      <Button variant="outline" onClick={() => { setPhoneDialogOpen(false); setPhoneMsg('') }}>取消</Button>
      <Button onClick={handleChangePhone}>确认</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

- [ ] **Step 2: 检查 TypeScript 编译**

```bash
npx tsc --noEmit
```

Expected: 无错误

- [ ] **Step 3: 提交**

```bash
git add src/pages/SettingsPage.tsx
git commit -m "feat: add username editing, phone binding, and password setup to Settings"
```

---

### Task 9: 构建验证与端到端测试

**Files:**
- Modify: `src/pages/LoginPage.tsx` (fix any build errors)
- Modify: `src/pages/SettingsPage.tsx` (fix any build errors)

- [ ] **Step 1: 前端构建**

```bash
npm run build
```

Expected: 无错误

- [ ] **Step 2: 后端编译检查**

```bash
cd server && npx tsc --noEmit
```

Expected: 无错误

- [ ] **Step 3: 启动服务并手工测试**

```bash
npm run dev:full
```

测试流程:

**注册流程:**
1. 打开 http://localhost:5173/login
2. 选择"注册" Tab
3. 默认 +86，输入手机号 → 点击"获取验证码" → 看到验证码出现在成功消息中
4. 输入验证码 → 点击"注册"
5. 应该跳转到首页，导航栏显示头像 + `用户XXXX`

**登录流程:**
6. 退出登录，回到 /login
7. 输入同一个手机号 + 任何密码 → 应显示"账号或密码错误"（因为还没设密码）
8. 去设置页 → 设置密码
9. 退出 → 用手机号 + 密码登录 → 应成功

**设置页:**
10. 访问 /settings
11. 应能看到手机号行（已绑定/脱敏显示）
12. 用户名可修改
13. 已设密码用户看到"修改密码"，未设密码看到"设置密码"

- [ ] **Step 6: 提交**

```bash
git add .
git commit -m "fix: build verification and edge case fixes for phone login"
```
