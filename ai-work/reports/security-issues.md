# 安全问题

## Finding: 验证码仅内存存储，无法水平扩展

**Severity**: High

**Location**: `server/src/services/verificationCode.ts:7-8`

**What I observed**:
验证码使用内存中的 `Map` 存储：
```ts
const codes = new Map<string, CodeEntry>()
const dailyCounts = new Map<string, number>()
```
这导致：
1. 服务重启后所有验证码失效
2. 多实例部署时验证码在不同实例间不共享
3. 内存泄漏风险（过期的验证码条目不会被自动清理，虽然 verify 时会删除，但用户可能永远不验证）

**Why it matters**:
- 生产环境通常需要多实例部署，内存存储会导致验证码验证失败
- 服务重启会影响用户体验（正在验证的用户需要重新获取）
- 长期运行可能累积大量过期条目

**Suggested approach** (do NOT implement):
将验证码存储迁移到 Redis 或数据库中，设置 TTL 自动过期。如果暂时不想引入 Redis，至少添加定时清理机制：
```ts
// 定期清理过期验证码
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of codes) {
    if (now > entry.expiresAt) codes.delete(key)
  }
}, 60_000)
```

---

## Finding: 密码最小长度仅 4 位

**Severity**: High

**Location**: `server/src/routes/auth.ts`（多处注册/密码重置接口）

**What I observed**:
后端密码验证逻辑中，密码最小长度要求为 4 位，不符合现代安全标准。

**Why it matters**:
- 4 位密码极易被暴力破解
- 不符合 OWASP 密码安全建议（至少 8 位，推荐 12 位以上）
- 如果数据库泄露，弱密码用户的账户极易被攻破

**Suggested approach** (do NOT implement):
将密码最小长度提高到 8 位，并增加复杂度要求（至少包含字母和数字）。同时在前端表单中也同步增加相同的验证规则，提供即时反馈。

---

## Finding: JWT 无 Refresh Token 机制

**Severity**: Medium

**Location**: `server/src/middleware/auth.ts`, `server/src/config.ts`

**What I observed**:
- JWT 有效期为 7 天（从 config 推断）
- 没有 Refresh Token 机制
- 401 时直接清除客户端存储，强制重新登录

**Why it matters**:
- 7 天有效期过长，如果 Token 泄露，攻击者有充足时间利用
- 没有 Refresh Token 意味着无法安全地延长会话
- 用户体验差：7 天后必须重新登录

**Suggested approach** (do NOT implement):
实现双 Token 机制：
1. Access Token：短期有效（15 分钟 - 1 小时）
2. Refresh Token：长期有效（7-30 天），存储在 httpOnly cookie 中
3. 提供 `/api/auth/refresh` 端点用于刷新 Access Token

---

## Finding: 数据库连接池缺少重连和优雅降级机制

**Severity**: Medium

**Location**: `server/src/db/pool.ts`

**What I observed**:
```ts
pool.on('error', (err) => {
  console.error('Unexpected pool error:', err)
})
```
只有错误日志记录，没有：
- 连接断开的重连机制
- 数据库不可用的优雅降级
- 连接池耗尽的预警

**Why it matters**:
- Neon 云数据库可能因网络波动或维护导致连接中断
- 没有重连机制会导致服务完全不可用，直到手动重启
- 连接池耗尽时请求会挂起，而不是快速失败

**Suggested approach** (do NOT implement):
1. 添加连接健康检查端点 `/health`
2. 实现指数退避重连逻辑
3. 配置连接池参数：`connectionTimeoutMillis` 和 `statement_timeout`

---

## Finding: 文件上传路径遍历风险

**Severity**: Low

**Location**: `server/src/routes/files.ts`

**What I observed**:
虽然代码使用了 `resolvePath` + `startsWith` 检查来防止目录遍历，但 `sendFile` 直接暴露文件系统路径。如果路径检查逻辑存在漏洞，攻击者可能访问服务器上的任意文件。

**Why it matters**:
- 文件上传是常见的攻击入口
- 如果存在路径检查绕过漏洞，可能导致敏感文件泄露

**Suggested approach** (do NOT implement):
1. 使用 UUID 重命名上传文件，不保留原始文件名
2. 将上传目录放在项目根目录之外
3. 限制文件类型白名单（仅允许图片、PDF、DOCX 等）
4. 添加文件大小限制

---

## Finding: 缺少 CSRF 保护

**Severity**: Medium

**Location**: `server/src/app.ts`

**What I observed**:
虽然使用了 `sameSite: 'lax'` 的 Cookie 设置，但缺少显式的 CSRF Token 机制。对于修改状态的操作（POST/PUT/DELETE），如果用户访问了恶意网站，存在 CSRF 攻击风险。

**Why it matters**:
- 攻击者可以构造恶意页面，诱导已登录用户执行非预期操作
- 虽然 sameSite=lax 提供了基础保护，但不够完整

**Suggested approach** (do NOT implement):
1. 为所有状态修改请求添加 CSRF Token 验证
2. 或使用 `sameSite: 'strict'`（注意可能影响用户体验）
3. 添加自定义请求头验证（如 `X-Requested-With`）

---

## Finding: 点赞操作非原子性，存在竞态条件

**Severity**: Medium

**Location**: `server/src/routes/knowledge.ts`（点赞相关逻辑）

**What I observed**:
点赞操作分为两步：
1. DELETE/INSERT 点赞记录
2. UPDATE 更新计数

这两步不在同一个数据库事务中，存在竞态条件。

**Why it matters**:
- 并发点赞时可能导致计数不一致
- 如果第一步成功但第二步失败，数据将处于不一致状态

**Suggested approach** (do NOT implement):
将点赞操作包裹在数据库事务中：
```ts
const client = await pool.connect()
try {
  await client.query('BEGIN')
  await client.query('DELETE/INSERT likes...')
  await client.query('UPDATE contents SET likes_count = ...')
  await client.query('COMMIT')
} catch (e) {
  await client.query('ROLLBACK')
  throw e
} finally {
  client.release()
}
```
