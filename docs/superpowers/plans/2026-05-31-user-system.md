# 用户系统精进 — 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 补齐用户系统基础功能：查看他人资料、设置页面、邮箱绑定/验证、修改密码、忘记密码

**Architecture:** 新建 `/settings` 和 `/users/:id` 等页面，独立干净实现，不重构已有工作代码。后端新增 settings 路由、邮件服务、登录历史表。

**Tech Stack:** Express 4 + TypeScript + PostgreSQL (Neon) + React 19 + TypeScript + Tailwind CSS 4 + shadcn/ui + Resend (邮件)

**Design Spec:** `docs/superpowers/specs/2026-05-31-user-system-design.md`

---

### Task 1: 数据库迁移

**Files:**
- Create: `server/sql/015_user_system.sql`

- [ ] **Step 1: 编写迁移 SQL**

```sql
-- 用户表新增字段
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verify_token VARCHAR(64);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_token VARCHAR(64);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_expires TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

-- 邮箱唯一约束（如果字段已存在但无约束）
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_email_key') THEN
    ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE (email);
  END IF;
END $$;

-- 登录历史表
CREATE TABLE IF NOT EXISTS login_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ip VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_login_history_user ON login_history(user_id, created_at DESC);
```

- [ ] **Step 2: 运行迁移**

```bash
cd d:/jiajiao && npx tsx server/src/db/migrate.ts
```

- [ ] **Step 3: 验证字段已添加**

用 MongoDB MCP 或 psql 查询：
```sql
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'users' AND column_name IN ('email', 'email_verified', 'last_active_at');
SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'login_history');
```

- [ ] **Step 4: 提交**

```bash
git add server/sql/015_user_system.sql
git commit -m "feat: add email fields, login_history table for user system"
```

---

### Task 2: 配置 + 邮件服务

**Files:**
- Modify: `server/src/config.ts`
- Create: `server/src/services/email.ts`
- Create: `server/.env.example` (更新)

- [ ] **Step 1: 更新 config.ts 添加邮件配置**

在现有导出后追加：
```ts
export const RESEND_API_KEY = process.env.RESEND_API_KEY || ''
export const EMAIL_FROM = process.env.EMAIL_FROM || 'noreply@huizhiwang.com'
export const APP_URL = process.env.APP_URL || 'http://localhost:5173'
```

- [ ] **Step 2: 创建邮件服务**

`server/src/services/email.ts`:
```ts
import { RESEND_API_KEY, EMAIL_FROM, APP_URL } from '../config.js'

interface SendEmailOptions {
  to: string
  subject: string
  html: string
}

export async function sendEmail({ to, subject, html }: SendEmailOptions): Promise<boolean> {
  if (!RESEND_API_KEY) {
    console.warn('[email] RESEND_API_KEY not set, skipping email to', to)
    return false
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to,
        subject,
        html,
      }),
    })

    if (!res.ok) {
      const body = await res.text()
      console.error('[email] Resend API error:', res.status, body)
      return false
    }
    return true
  } catch (err) {
    console.error('[email] send error:', err)
    return false
  }
}

export function sendVerificationEmail(to: string, token: string): Promise<boolean> {
  const link = `${APP_URL}/api/settings/email/verify/${token}`
  return sendEmail({
    to,
    subject: '验证你的邮箱 - 汇知网',
    html: `<p>点击下方链接验证你的邮箱：</p><p><a href="${link}">${link}</a></p><p>该链接 24 小时内有效。</p>`,
  })
}

export function sendPasswordResetEmail(to: string, token: string): Promise<boolean> {
  const resetUrl = `${APP_URL}/reset-password?token=${token}`
  return sendEmail({
    to,
    subject: '重置密码 - 汇知网',
    html: `<p>点击下方链接重置你的密码：</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>该链接 1 小时内有效。如非本人操作请忽略。</p>`,
  })
}
```

- [ ] **Step 3: 安装 resend 依赖（可选，当前用 fetch）**

不需要额外依赖——直接用 `fetch` 调用 Resend REST API。

- [ ] **Step 4: 提交**

```bash
git add server/src/config.ts server/src/services/email.ts
git commit -m "feat: add email service with Resend API"
```

---

### Task 3: settings 路由 (密码修改 + 邮箱管理)

**Files:**
- Create: `server/src/routes/settings.ts`
- Modify: `server/src/index.ts` (注册路由)

- [ ] **Step 1: 创建 settings 路由文件**

`server/src/routes/settings.ts`:
```ts
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { pool } from '../db/pool.js'
import { authenticate } from '../middleware/auth.js'
import { sendVerificationEmail } from '../services/email.js'

export const settingsRouter = Router()

// 所有 settings 路由都需要认证
settingsRouter.use(authenticate)

// PATCH /api/settings/profile — 修改个人资料
settingsRouter.patch('/profile', async (req, res) => {
  try {
    const { bio, selfIntro, goodAt, avatar } = req.body
    const sets: string[] = []
    const params: unknown[] = [req.user!.userId]

    if (bio !== undefined) { params.push(bio); sets.push(`bio = $${params.length}`) }
    if (selfIntro !== undefined) { params.push(selfIntro); sets.push(`self_intro = $${params.length}`) }
    if (goodAt !== undefined) { params.push(goodAt); sets.push(`good_at = $${params.length}`) }
    if (avatar !== undefined) { params.push(avatar); sets.push(`avatar = $${params.length}`) }

    if (sets.length === 0) { res.status(400).json({ error: '没有要更新的字段' }); return }

    sets.push('updated_at = now()')
    const { rows: [updated] } = await pool.query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING id, username, avatar, bio, self_intro, good_at, role, email, email_verified`,
      params
    )
    res.json({
      id: updated.id, username: updated.username, avatar: updated.avatar,
      bio: updated.bio || '', selfIntro: updated.self_intro,
      goodAt: updated.good_at || [], role: updated.role,
      email: updated.email, emailVerified: updated.email_verified,
    })
  } catch (err) {
    console.error('PATCH /api/settings/profile error:', err)
    res.status(500).json({ error: '更新失败' })
  }
})

// PUT /api/settings/password — 修改密码
settingsRouter.put('/password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: '请提供当前密码和新密码' }); return
    }
    if (typeof newPassword !== 'string' || newPassword.length < 4) {
      res.status(400).json({ error: '新密码至少4位' }); return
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

// PUT /api/settings/email — 绑定/修改邮箱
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

// POST /api/settings/email/verify — 重新发送验证邮件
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

// GET /api/settings/login-history — 登录历史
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
```

- [ ] **Step 2: 注册 settings 路由到主服务**

在 `server/src/index.ts` 中添加：
```ts
import { settingsRouter } from './routes/settings.js'

// 在其他路由注册附近添加：
app.use('/api/settings', settingsRouter)
```

同时确保 `crypto` 已可用（Node.js 内置，无需安装）。

- [ ] **Step 3: 提交**

```bash
git add server/src/routes/settings.ts server/src/index.ts
git commit -m "feat: add settings routes (password, email, login history)"
```

---

### Task 4: 邮箱验证的公开端点 + auth 路由更新

**Files:**
- Modify: `server/src/routes/auth.ts`
- Modify: `server/src/index.ts` (或用 settings 路由)

- [ ] **Step 1: 添加邮箱验证公开端点**

因为邮箱验证链接是 GET 请求，用户在邮件中点击，不能带认证。在 `server/src/routes/auth.ts` 末尾添加（或在 settingsRouter 外用独立路由）：

在 `server/src/index.ts` 中添加：
```ts
// 邮箱验证 — 公开端点，用户从邮件链接点击
app.get('/api/settings/email/verify/:token', async (req, res) => {
  try {
    const { token } = req.params
    const { rows: [user] } = await pool.query(
      'SELECT id FROM users WHERE email_verify_token = $1',
      [token]
    )
    if (!user) {
      res.status(400).json({ error: '验证链接无效或已过期' }); return
    }
    await pool.query(
      "UPDATE users SET email_verified = true, email_verify_token = NULL, updated_at = now() WHERE id = $1",
      [user.id]
    )
    res.redirect('/settings?verified=true')
  } catch (err) {
    console.error('Email verify error:', err)
    res.status(500).json({ error: '验证失败' })
  }
})
```

- [ ] **Step 2: 更新注册端点接受 email**

在 `server/src/routes/auth.ts` 的 register 处理函数中，将：
```ts
const { username, password } = req.body
```
改为：
```ts
const { username, password, email } = req.body
```

将 INSERT 语句改为包含 email 字段：
```ts
const passwordHash = await bcrypt.hash(password, 10)
const { rows: [user] } = await pool.query(
  `INSERT INTO users (username, password_hash, role, email, email_verified)
   VALUES ($1, $2, 'user', $3, false)
   RETURNING id, username, avatar, bio, self_intro, good_at, role, email, email_verified`,
  [username, passwordHash, email || null]
)
```

返回时增加 email 字段：
```ts
res.json({
  user: {
    id: user.id, username: user.username, avatar: user.avatar,
    bio: user.bio || '知识探索者', selfIntro: user.self_intro,
    goodAt: user.good_at || [], role: user.role,
    email: user.email, emailVerified: user.email_verified,
  },
})
```

- [ ] **Step 3: 更新登录端点写入 login_history + last_active_at**

在 `server/src/routes/auth.ts` 的 login 处理函数中，`res.json(...)` 之前添加：
```ts
// 记录登录历史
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
```

同样在 login 返回的 user 对象中增加 email 字段。

- [ ] **Step 4: 更新 GET /me 端点返回 email 字段**

将 `auth.ts` 中 `/me` 的 SQL 查询改为包含 email：
```ts
'SELECT id, username, avatar, bio, self_intro, good_at, role, email, email_verified FROM users WHERE id = $1'
```

返回时增加 email 字段。

- [ ] **Step 5: 忘记密码 + 重置密码端点**

在 `server/src/routes/auth.ts` 中添加：
```ts
// POST /api/auth/forgot-password
authRouter.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body
    if (!email) { res.status(400).json({ error: '请输入邮箱地址' }); return }

    const { rows: [user] } = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    )
    // 无论用户是否存在都返回成功（防止邮箱枚举攻击）
    if (!user) { res.json({ ok: true, message: '如果该邮箱已注册，将收到重置邮件' }); return }

    const token = crypto.randomBytes(32).toString('hex')
    await pool.query(
      'UPDATE users SET password_reset_token = $1, password_reset_expires = now() + interval \'1 hour\' WHERE id = $2',
      [token, user.id]
    )

    await sendPasswordResetEmail(email, token)
    res.json({ ok: true, message: '如果该邮箱已注册，将收到重置邮件' })
  } catch (err) {
    console.error('Forgot password error:', err)
    res.status(500).json({ error: '操作失败' })
  }
})

// POST /api/auth/reset-password
authRouter.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body
    if (!token || !password) { res.status(400).json({ error: '参数不完整' }); return }
    if (typeof password !== 'string' || password.length < 4) {
      res.status(400).json({ error: '新密码至少4位' }); return
    }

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
```

需要在 `auth.ts` 文件顶部添加：
```ts
import crypto from 'crypto'
import { sendPasswordResetEmail } from '../services/email.js'
```

- [ ] **Step 6: 提交**

```bash
git add server/src/routes/auth.ts server/src/index.ts
git commit -m "feat: email verify endpoint, register/login with email, forgot/reset password"
```

---

### Task 5: 用户 API 更新

**Files:**
- Modify: `server/src/routes/users.ts`

- [ ] **Step 1: GET /api/users/:id 使用 optionalAuth，返回协作评分**

将 `GET /:id` 的中间件从无认证改为 `optionalAuth`：
```ts
import { authenticate, optionalAuth } from '../middleware/auth.js'

usersRouter.get('/:id', optionalAuth, async (req, res) => {
```

在返回的 user 对象中增加 `email` 相关的逻辑仅返回给自己：
```ts
const isSelf = req.user?.userId === user.id

res.json({
  user: {
    id: user.id, username: user.username, avatar: user.avatar,
    bio: user.bio || '', selfIntro: user.self_intro,
    goodAt: user.good_at || [], role: user.role,
    email: isSelf ? user.email : undefined,
    emailVerified: isSelf ? user.email_verified : undefined,
  },
  knowledge,
  posts,
})
```

同时 SQL 查询改为包含 email 字段：
```ts
'SELECT id, username, avatar, bio, self_intro, good_at, role, email, email_verified FROM users WHERE id = $1'
```

- [ ] **Step 2: 提交**

```bash
git add server/src/routes/users.ts
git commit -m "feat: optionalAuth on user profile, return email to self"
```

---

### Task 6: 前端类型更新

**Files:**
- Modify: `src/types/index.ts`
- Modify: `src/store/authStore.ts`

- [ ] **Step 1: 更新 User 类型**

```ts
export interface User {
  id: string
  username: string
  avatar: string
  bio: string
  selfIntro?: string
  goodAt?: string[]
  role: 'user' | 'admin'
  email?: string
  emailVerified?: boolean
}
```

新增类型：
```ts
export interface LoginHistoryEntry {
  ip: string
  userAgent: string
  createdAt: string
}
```

- [ ] **Step 2: 更新 authStore 的 User 类型**

在 `src/store/authStore.ts` 中确保 `login()` 和 `updateUser()` 能处理新增的 `email` / `emailVerified` 字段。Zustand store 中的 user 字段应同步更新。

- [ ] **Step 3: 提交**

```bash
git add src/types/index.ts src/store/authStore.ts
git commit -m "feat: add email, LoginHistoryEntry types, update authStore"
```

---

### Task 7: UserProfilePage — 查看他人资料

**Files:**
- Create: `src/pages/UserProfilePage.tsx`

- [ ] **Step 1: 创建页面组件**

`src/pages/UserProfilePage.tsx` — 横幅式布局：

```tsx
import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/store/authStore'
import { MessageCircle } from 'lucide-react'
import type { User, KnowledgeItem } from '@/types'

interface ProfileData {
  user: User
  knowledge: KnowledgeItem[]
  posts: Array<{ id: string; title: string; status: string; type?: string; likesCount: number; commentsCount: number; createdAt: string }>
}

export default function UserProfilePage() {
  const { id } = useParams<{ id: string }>()
  const { user: me } = useAuthStore()
  const [data, setData] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('knowledge')

  useEffect(() => {
    setLoading(true)
    fetch(`/api/users/${id}`)
      .then(r => { if (!r.ok) throw new Error('Not found'); return r.json() })
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-40 bg-muted animate-pulse rounded-xl" />
        <div className="h-8 bg-muted animate-pulse rounded w-48" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground text-lg">用户不存在</p>
        <Link to="/" className="text-primary hover:underline mt-2 inline-block">返回首页</Link>
      </div>
    )
  }

  const { user, knowledge, posts } = data
  const isSelf = me?.id === user.id

  return (
    <div>
      {/* Banner */}
      <div className="h-40 bg-gradient-to-br from-primary/20 via-accent/10 to-secondary/20 rounded-xl" />

      <div className="px-4 sm:px-6">
        {/* Avatar + Name */}
        <div className="flex items-end gap-4 -mt-12 mb-4">
          <div className="w-24 h-24 rounded-full bg-primary/10 border-4 border-background flex items-center justify-center text-2xl font-bold text-primary shrink-0">
            {user.avatar ? <img src={user.avatar} alt={user.username} className="w-full h-full rounded-full object-cover" /> : user.username.slice(0, 2).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0 pb-1">
            <h1 className="text-2xl font-bold font-[family-name:var(--font-heading)]">{user.username}</h1>
            <p className="text-sm text-muted-foreground">{user.bio || '这个人很懒，什么都没写'}</p>
          </div>
          {!isSelf && (
            <Link to={`/messages/${user.id}`}>
              <Button size="sm" variant="outline" className="gap-1">
                <MessageCircle className="w-4 h-4" /> 发消息
              </Button>
            </Link>
          )}
        </div>

        {/* Self-intro */}
        {user.selfIntro && (
          <p className="text-sm text-muted-foreground mb-3 leading-relaxed">{user.selfIntro}</p>
        )}

        {/* Skills */}
        {user.goodAt && user.goodAt.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {user.goodAt.map(skill => (
              <Badge key={skill} variant="secondary" className="text-xs font-normal">{skill}</Badge>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab} className="mt-4">
        <TabsList className="bg-secondary/50">
          <TabsTrigger value="knowledge" className="text-sm">知识</TabsTrigger>
          <TabsTrigger value="posts" className="text-sm">帖子</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Content */}
      <div className="mt-4 space-y-3">
        {tab === 'knowledge' && (knowledge.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">暂无知识内容</p>
        ) : knowledge.map(item => (
          <Link key={item.id} to={`/zhizhiwu/${item.id}`}>
            <Card className="card-hover border-0 shadow-sm">
              <CardContent className="p-4">
                <h3 className="font-medium mb-1">{item.title}</h3>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>{item.likesCount ?? 0} 赞</span>
                  <span>{item.commentsCount ?? 0} 评论</span>
                  <span>{new Date(item.createdAt).toLocaleDateString('zh-CN')}</span>
                </div>
              </CardContent>
            </Card>
          </Link>
        )))}
        {tab === 'posts' && (posts.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">暂无帖子</p>
        ) : posts.map(item => (
          <Link key={item.id} to={`/${item.type === 'collaboration' ? 'collaboration' : 'community'}/${item.id}`}>
            <Card className="card-hover border-0 shadow-sm">
              <CardContent className="p-4">
                <h3 className="font-medium mb-1">{item.title}</h3>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="text-xs font-normal">
                    {item.type === 'collaboration' ? '协作' : '社区'}
                  </Badge>
                  {item.status !== 'published' && (
                    <Badge variant="outline" className="text-xs font-normal text-amber-600 border-amber-300">
                      {item.status}
                    </Badge>
                  )}
                  <span>{item.likesCount ?? 0} 赞</span>
                  <span>{item.commentsCount ?? 0} 评论</span>
                </div>
              </CardContent>
            </Card>
          </Link>
        )))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: 提交**

```bash
git add src/pages/UserProfilePage.tsx
git commit -m "feat: add UserProfilePage with banner layout"
```

---

### Task 8: SettingsPage

**Files:**
- Create: `src/pages/SettingsPage.tsx`

- [ ] **Step 1: 创建设置页面**

`src/pages/SettingsPage.tsx` — 单列垂直式布局：

```tsx
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAuthStore } from '@/store/authStore'
import { ArrowLeft, Check, X } from 'lucide-react'

export default function SettingsPage() {
  const { user, updateUser } = useAuthStore()
  const navigate = useNavigate()

  // Profile state
  const [bio, setBio] = useState(user?.bio || '')
  const [selfIntro, setSelfIntro] = useState(user?.selfIntro || '')
  const [goodAt, setGoodAt] = useState(user?.goodAt?.join(', ') || '')
  const [profileMsg, setProfileMsg] = useState('')

  // Password state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordMsg, setPasswordMsg] = useState('')

  // Email state
  const [email, setEmail] = useState(user?.email || '')
  const [emailMsg, setEmailMsg] = useState('')

  useEffect(() => {
    if (!user) navigate('/login')
    // Check for email verified redirect
    if (new URLSearchParams(window.location.search).get('verified') === 'true') {
      setEmailMsg('邮箱验证成功！')
    }
  }, [user, navigate])

  const handleSaveProfile = async () => {
    setProfileMsg('')
    const res = await fetch('/api/settings/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bio,
        selfIntro,
        goodAt: goodAt.split(',').map(s => s.trim()).filter(Boolean),
      }),
    })
    if (res.ok) {
      const data = await res.json()
      updateUser(data)
      setProfileMsg('保存成功')
    } else {
      const data = await res.json().catch(() => ({}))
      setProfileMsg(data.error || '保存失败')
    }
  }

  const handleChangePassword = async () => {
    setPasswordMsg('')
    if (!currentPassword || !newPassword) {
      setPasswordMsg('请填写所有字段'); return
    }
    const res = await fetch('/api/settings/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    })
    if (res.ok) {
      setPasswordMsg('密码修改成功')
      setCurrentPassword('')
      setNewPassword('')
    } else {
      const data = await res.json().catch(() => ({}))
      setPasswordMsg(data.error || '修改失败')
    }
  }

  const handleBindEmail = async () => {
    setEmailMsg('')
    if (!email.includes('@')) { setEmailMsg('请输入有效邮箱'); return }
    const res = await fetch('/api/settings/email', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })
    if (res.ok) {
      const data = await res.json()
      updateUser({ email: data.email, emailVerified: data.emailVerified })
      setEmailMsg('验证邮件已发送，请检查邮箱')
    } else {
      const data = await res.json().catch(() => ({}))
      setEmailMsg(data.error || '绑定失败')
    }
  }

  const handleResendVerify = async () => {
    setEmailMsg('')
    const res = await fetch('/api/settings/email/verify', { method: 'POST' })
    if (res.ok) {
      setEmailMsg('验证邮件已重新发送')
    } else {
      const data = await res.json().catch(() => ({}))
      setEmailMsg(data.error || '发送失败')
    }
  }

  if (!user) return null

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" onClick={() => navigate('/profile')}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-2xl font-bold font-[family-name:var(--font-heading)]">设置</h1>
      </div>

      {/* Profile Section */}
      <div className="mb-8">
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">个人资料</h3>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5 space-y-4">
            <div>
              <label className="text-sm font-medium">简介</label>
              <Input value={bio} onChange={e => setBio(e.target.value)} placeholder="简短介绍自己" className="mt-1" maxLength={200} />
            </div>
            <div>
              <label className="text-sm font-medium">自我简介</label>
              <Textarea value={selfIntro} onChange={e => setSelfIntro(e.target.value)} placeholder="更详细的自我介绍..." className="mt-1" rows={3} />
            </div>
            <div>
              <label className="text-sm font-medium">擅长技能（逗号分隔）</label>
              <Input value={goodAt} onChange={e => setGoodAt(e.target.value)} placeholder="React, TypeScript, Node.js" className="mt-1" />
            </div>
            <div className="flex items-center justify-between">
              <Button onClick={handleSaveProfile}>保存</Button>
              {profileMsg && <span className={`text-sm ${profileMsg.includes('成功') ? 'text-green-600' : 'text-red-600'}`}>{profileMsg}</span>}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Account Security Section */}
      <div className="mb-8">
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-3">账号安全</h3>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-0 divide-y divide-border">
            {/* Email */}
            <div className="p-5 flex items-center justify-between">
              <div>
                <span className="font-medium">邮箱</span>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {user.emailVerified ? '已验证' : user.email ? '未验证' : '未绑定'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Input value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className="w-48 text-sm" />
                <Button size="sm" variant="outline" onClick={handleBindEmail}>绑定</Button>
                {user.email && !user.emailVerified && (
                  <Button size="sm" variant="ghost" onClick={handleResendVerify}>重发验证</Button>
                )}
              </div>
            </div>
            {emailMsg && <div className="px-5 py-2 text-xs text-muted-foreground bg-secondary/30">{emailMsg}</div>}

            {/* Password */}
            <div className="p-5">
              <div className="font-medium mb-2">修改密码</div>
              <div className="space-y-2">
                <Input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="当前密码" />
                <Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="新密码（至少4位）" />
              </div>
              <div className="flex items-center justify-between mt-3">
                <Button size="sm" onClick={handleChangePassword}>修改密码</Button>
                {passwordMsg && <span className={`text-sm ${passwordMsg.includes('成功') ? 'text-green-600' : 'text-red-600'}`}>{passwordMsg}</span>}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: 检查 shadcn/ui 组件是否存在**

确认 `Textarea` 组件存在于 `src/components/ui/textarea.tsx`。如果不存在，需要先创建。

- [ ] **Step 3: 提交**

```bash
git add src/pages/SettingsPage.tsx
git commit -m "feat: add SettingsPage with profile, password, email sections"
```

---

### Task 9: 忘记密码 + 重置密码页面

**Files:**
- Create: `src/pages/ForgotPasswordPage.tsx`
- Create: `src/pages/ResetPasswordPage.tsx`

- [ ] **Step 1: 创建 ForgotPasswordPage**

`src/pages/ForgotPasswordPage.tsx`:
```tsx
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ArrowLeft, Mail } from 'lucide-react'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.includes('@')) { setError('请输入有效邮箱'); return }
    setLoading(true)
    setError('')
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    })
    setLoading(false)
    if (res.ok) {
      setSent(true)
    } else {
      const data = await res.json().catch(() => ({}))
      setError(data.error || '发送失败')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm border-0 shadow-lg">
        <CardContent className="p-6">
          <Link to="/login" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="w-4 h-4" /> 返回登录
          </Link>

          {sent ? (
            <div className="text-center py-4">
              <Mail className="w-12 h-12 text-primary/40 mx-auto mb-3" />
              <h2 className="text-lg font-bold mb-2 font-[family-name:var(--font-heading)]">邮件已发送</h2>
              <p className="text-sm text-muted-foreground">如果该邮箱已注册，你将收到重置密码的邮件。请检查收件箱。</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <h2 className="text-lg font-bold mb-1 font-[family-name:var(--font-heading)]">忘记密码</h2>
              <p className="text-sm text-muted-foreground mb-4">输入注册邮箱，我们将发送重置链接。</p>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className="mb-3" />
              {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? '发送中...' : '发送重置链接'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 2: 创建 ResetPasswordPage**

`src/pages/ResetPasswordPage.tsx`:
```tsx
import { useState } from 'react'
import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 4) { setError('密码至少4位'); return }
    if (password !== confirm) { setError('两次密码不一致'); return }

    setLoading(true)
    setError('')
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
    })
    setLoading(false)
    if (res.ok) {
      navigate('/login?reset=true')
    } else {
      const data = await res.json().catch(() => ({}))
      setError(data.error || '重置失败')
    }
  }

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-sm border-0 shadow-lg">
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground mb-4">无效的重置链接</p>
            <Link to="/forgot-password" className="text-primary hover:underline text-sm">重新申请</Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm border-0 shadow-lg">
        <CardContent className="p-6">
          <form onSubmit={handleSubmit}>
            <h2 className="text-lg font-bold mb-4 font-[family-name:var(--font-heading)]">重置密码</h2>
            <Input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="新密码（至少4位）" className="mb-2" />
            <Input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="确认新密码" className="mb-3" />
            {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? '重置中...' : '重置密码'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
```

- [ ] **Step 3: 提交**

```bash
git add src/pages/ForgotPasswordPage.tsx src/pages/ResetPasswordPage.tsx
git commit -m "feat: add forgot/reset password pages"
```

---

### Task 10: LoginPage + ProfilePage 更新 + 路由注册

**Files:**
- Modify: `src/pages/LoginPage.tsx`
- Modify: `src/pages/ProfilePage.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: LoginPage 添加"忘记密码"链接和注册时的邮箱字段**

在 `LoginPage.tsx` 密码输入框下方添加：
```tsx
<div className="flex justify-end">
  <Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-primary">
    忘记密码？
  </Link>
</div>
```

在注册表单中添加邮箱字段（密码和确认密码之间）：
```tsx
<div className="space-y-1">
  <label htmlFor="reg-email" className="text-sm font-medium">邮箱（选填）</label>
  <Input id="reg-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="用于找回密码" />
</div>
```

注册时提交 email：
```ts
const body: Record<string, string> = { username, password }
if (email) body.email = email
```

需要添加 `email` 状态和 `Link` 导入。

- [ ] **Step 2: ProfilePage "编辑资料"按钮改为跳转 /settings**

将 `EditProfileDialog` 的触发按钮：
```tsx
<Button variant="outline" size="sm" onClick={() => navigate('/settings')}>
  编辑资料
</Button>
```

保留 `EditProfileDialog` 组件不动，后续可以删除或保留。

- [ ] **Step 3: App.tsx 注册新路由**

在 `<Route element={<AppLayout />}>` 内添加：
```tsx
<Route path="/users/:id" element={<UserProfilePage />} />
<Route path="/settings" element={<SettingsPage />} />
```

在 `<Route element={<AppLayout />}>` 外（与 `/login` 同级）添加：
```tsx
<Route path="/forgot-password" element={<ForgotPasswordPage />} />
<Route path="/reset-password" element={<ResetPasswordPage />} />
```

导入新页面组件：
```tsx
import UserProfilePage from '@/pages/UserProfilePage'
import SettingsPage from '@/pages/SettingsPage'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'
import ResetPasswordPage from '@/pages/ResetPasswordPage'
```

- [ ] **Step 4: 全局搜索用户名/头像链接，改为 Link to /users/:id**

在 `src/` 目录下搜索渲染作者信息的位置，将头像和用户名包裹为 `<Link to={/users/${authorId}}>`。主要位置：
- 内容卡片列表中的作者信息（各列表页）
- 评论列表中的用户名
- 详情页的作者区域

- [ ] **Step 5: 提交**

```bash
git add src/pages/LoginPage.tsx src/pages/ProfilePage.tsx src/App.tsx
git commit -m "feat: wire up new routes, forgot password link, email in register"
```

---

### Task 11: E2E 测试（Playwright）

**Files:**
- Create: `e2e/user-system.spec.ts`

- [ ] **Step 1: 编写 E2E 测试**

```ts
import { test, expect } from '@playwright/test'

test.describe('User System', () => {
  test('can view another user profile', async ({ page }) => {
    await page.goto('/users/00000000-0000-0000-0000-000000000001')
    // 即使不存在也应该显示 "用户不存在" 而非崩溃
    await expect(page.locator('text=用户不存在')).toBeVisible()
  })

  test('forgot password page renders', async ({ page }) => {
    await page.goto('/forgot-password')
    await expect(page.locator('text=忘记密码')).toBeVisible()
    await expect(page.locator('text=返回登录')).toBeVisible()
  })

  test('reset password page without token shows error', async ({ page }) => {
    await page.goto('/reset-password')
    await expect(page.locator('text=无效的重置链接')).toBeVisible()
  })

  test('login page has forgot password link', async ({ page }) => {
    await page.goto('/login')
    await expect(page.locator('text=忘记密码？')).toBeVisible()
  })

  test('settings page redirects to login when unauthenticated', async ({ page }) => {
    await page.goto('/settings')
    await page.waitForURL('**/login**')
  })
})
```

- [ ] **Step 2: 运行测试**

```bash
npx playwright test e2e/user-system.spec.ts
```

- [ ] **Step 3: 提交**

```bash
git add e2e/user-system.spec.ts
git commit -m "test: add E2E tests for user system pages"
```

---

### Task 12: 最终验证

- [ ] **Step 1: 启动完整应用**

```bash
cd d:/jiajiao && npm run dev:full
```

- [ ] **Step 2: 手动验证清单**

| 操作 | 预期 |
|------|------|
| 访问 `/users/:id`（不存在的用户） | 显示"用户不存在" |
| 访问 `/forgot-password` | 显示忘记密码表单，有返回登录链接 |
| 访问 `/reset-password`（无 token） | 显示"无效的重置链接" |
| 访问 `/login` | 看到"忘记密码？"链接 |
| 注册时填写邮箱 | 注册成功，email 字段保存 |
| 登录 | login_history 有记录，last_active_at 更新 |
| 访问 `/settings`（未登录） | 跳转到登录页 |
| 访问 `/settings`（已登录） | 看到个人资料和账号安全分区 |
| 修改密码 | 旧密码错误→403，成功→200 |
| 绑定邮箱 | 无效邮箱→400，有效→202（或成功） |

- [ ] **Step 3: 运行后端测试**

```bash
cd d:/jiajiao && npx vitest run
```

---

## 变更文件汇总

| 操作 | 文件 |
|------|------|
| Create | `server/sql/015_user_system.sql` |
| Create | `server/src/services/email.ts` |
| Create | `server/src/routes/settings.ts` |
| Create | `src/pages/UserProfilePage.tsx` |
| Create | `src/pages/SettingsPage.tsx` |
| Create | `src/pages/ForgotPasswordPage.tsx` |
| Create | `src/pages/ResetPasswordPage.tsx` |
| Create | `e2e/user-system.spec.ts` |
| Modify | `server/src/config.ts` |
| Modify | `server/src/index.ts` |
| Modify | `server/src/routes/auth.ts` |
| Modify | `server/src/routes/users.ts` |
| Modify | `src/types/index.ts` |
| Modify | `src/store/authStore.ts` |
| Modify | `src/pages/LoginPage.tsx` |
| Modify | `src/pages/ProfilePage.tsx` |
| Modify | `src/App.tsx` |

**不动:** `EditProfileDialog.tsx`, `main.tsx`, `ChatPage.tsx`, `MessagesPage.tsx`, `FriendsPage.tsx`, 其他所有内容模块页面。
