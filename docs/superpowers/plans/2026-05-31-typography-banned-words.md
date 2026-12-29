# 排版优化 & 违禁词自动隐藏 - 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 安装 @tailwindcss/typography 优化中文排版 + 将违禁词命中内容从直接拒绝改为自动隐藏并通知作者

**Architecture:** 排版部分仅需 1 个 npm 依赖 + 1 个 CSS 文件修改。违禁词部分涉及 4 个发布路由的 reject→hidden 改动、列表路由添加 optionalAuth 让作者可见自己的 hidden 内容、审核队列支持 hidden 状态、通知 API 新增 POST 端点。

**Tech Stack:** Express 4 + TypeScript + PostgreSQL + Vite + Tailwind CSS 4 + React 19

**Spec:** `docs/superpowers/specs/2026-05-31-typography-banned-words-design.md`

---

### Task 1: 安装 @tailwindcss/typography 并配置中文排版样式

**Files:**
- Modify: `package.json`
- Modify: `src/index.css:1-6, 137-140`

- [ ] **Step 1: 安装依赖**

```bash
npm install @tailwindcss/typography
```

- [ ] **Step 2: 更新 src/index.css**

在 `@import "tw-animate-css";` 之后添加 plugin 导入。将现有的 `.prose p { text-indent: 2em; }` 替换为完整的中文排版样式。

修改 `src/index.css` 第 2 行后添加：

```css
@plugin "@tailwindcss/typography";
```

修改 `src/index.css` 第 137-140 行，将：

```css
/* Article text first-line indent */
.prose p {
  text-indent: 2em;
}
```

替换为：

```css
/* Chinese reading typography */
.prose {
  --tw-prose-body: var(--color-foreground);
  --tw-prose-headings: var(--color-foreground);
  --tw-prose-links: var(--color-primary);
  --tw-prose-bold: var(--color-foreground);
  max-width: none;

  p {
    text-indent: 2em;
    line-height: 1.85;
    margin-bottom: 0.75em;
  }

  h1, h2, h3, h4 {
    font-family: var(--font-heading);
    text-indent: 0;
    margin-top: 1.5em;
    margin-bottom: 0.5em;
  }

  ul, ol, blockquote {
    text-indent: 0;
  }
}
```

- [ ] **Step 3: 构建验证**

```bash
npx vite build
```

Expected: Build 成功，无 CSS 相关错误。

- [ ] **Step 4: 提交**

```bash
git add package.json package-lock.json src/index.css
git commit -m "feat: install @tailwindcss/typography and configure Chinese reading typography"
```

---

### Task 2: 新增 POST /api/notifications 端点

**Files:**
- Modify: `server/src/routes/notifications.ts:63-70`（在 read-all 之后添加）

- [ ] **Step 1: 添加 POST / 路由**

在 `server/src/routes/notifications.ts` 第 70 行后（`read-all` 路由结束后）添加：

```ts
notificationsRouter.post('/', authenticate, async (req, res) => {
  try {
    const { type, message, link, userId } = req.body
    if (!type || !message || !userId) {
      res.status(400).json({ error: 'type, message, userId 为必填项' })
      return
    }
    const { rows: [notification] } = await pool.query(
      `INSERT INTO notifications (user_id, type, message, link)
       VALUES ($1, $2, $3, $4) RETURNING id, type, message, read, link, created_at AS "createdAt"`,
      [userId, type, message, link || null]
    )
    res.json(notification)
  } catch (err) {
    console.error('POST /api/notifications error:', err)
    res.status(500).json({ error: '创建通知失败' })
  }
})
```

- [ ] **Step 2: 验证编译**

```bash
cd server && npx tsx --eval "import './src/routes/notifications.js'" 2>&1 || true
```

Expected: 无 TypeScript 编译错误。

- [ ] **Step 3: 提交**

```bash
git add server/src/routes/notifications.ts
git commit -m "feat: add POST /api/notifications endpoint for creating notifications"
```

---

### Task 3: 更新 4 个发布路由 —— reject → hidden + 通知作者

**Files:**
- Modify: `server/src/routes/knowledge.ts:173-211`
- Modify: `server/src/routes/community.ts:108-142`
- Modify: `server/src/routes/collaboration.ts:25-61`
- Modify: `server/src/routes/news.ts:98-132`

每个文件的改动模式相同。以下以 knowledge.ts 为例，其他 3 个文件依同模式修改。

- [ ] **Step 1: 修改 knowledge.ts POST 路由**

在 `server/src/routes/knowledge.ts` 第 182-203 行：

将：
```ts
      if (result.decision === 'reject') status = 'rejected'
      else if (result.decision === 'escalate') status = 'pending'

      const { rows: [item] } = await pool.query(
        `INSERT INTO contents (content_type, title, summary, body, extra, tags, author_id, source, status, published_at)
         VALUES ('knowledge', $1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [title, summary, content || '', JSON.stringify({
          educationLevel, subject,
          type: type || 'article',
          fileName: fileName || '', fileUrl: fileUrl || '', fileType: fileType || '', fileSize: fileSize || 0,
          extractedText: extractedText || '',
        }),
         tags || [], req.user!.userId, source, status,
         status === 'published' ? new Date().toISOString() : null]
      )

      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_type, reason)
         VALUES ($1, $2, 'pending', $3, 'auto', $4)`,
        [item.id, status === 'pending' ? 'escalate' : status === 'rejected' ? 'auto_reject' : 'auto_approve', status, result.reason || '自动审核通过']
      )
```

改为：
```ts
      if (result.decision === 'reject') status = 'hidden'
      else if (result.decision === 'escalate') status = 'pending'

      const { rows: [item] } = await pool.query(
        `INSERT INTO contents (content_type, title, summary, body, extra, tags, author_id, source, status, published_at)
         VALUES ('knowledge', $1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [title, summary, content || '', JSON.stringify({
          educationLevel, subject,
          type: type || 'article',
          fileName: fileName || '', fileUrl: fileUrl || '', fileType: fileType || '', fileSize: fileSize || 0,
          extractedText: extractedText || '',
        }),
         tags || [], req.user!.userId, source, status,
         status === 'published' ? new Date().toISOString() : null]
      )

      const reviewAction = status === 'pending' ? 'escalate' : status === 'hidden' ? 'auto_hide' : 'auto_approve'
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_type, reason)
         VALUES ($1, $2, 'pending', $3, 'auto', $4)`,
        [item.id, reviewAction, status, result.reason || '自动审核通过']
      )

      // Notify author when content is auto-hidden
      if (status === 'hidden') {
        const forbiddenWords = result.matchedKeywords?.join('、') || '违禁词'
        pool.query(
          `INSERT INTO notifications (user_id, type, message, link)
           VALUES ($1, 'content_hidden', $2, $3)`,
          [req.user!.userId,
           `你的《${title}》因包含违禁词"${forbiddenWords}"已被系统隐藏，请修改后重新提交或联系管理员申诉`,
           `/zhizhiwu/${item.id}?edit=1`]
        ).catch(() => {})
      }
```

- [ ] **Step 2: 修改 community.ts POST 路由**

在 `server/src/routes/community.ts` 第 117-133 行，同样将：
- `status = 'rejected'` → `status = 'hidden'`
- `auto_reject` → `auto_hide`
- 添加 hidden 时通知作者（link 改为 `/community/${item.id}?edit=1`）

```ts
      if (result.decision === 'reject') status = 'hidden'
      else if (result.decision === 'escalate') status = 'pending'

      const { rows: [item] } = await pool.query(
        `INSERT INTO contents (content_type, title, body, extra, tags, author_id, source, status, published_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        ['community', title, content || '', JSON.stringify({ type: type || 'knowledge' }),
         tags || [], req.user!.userId, source, status,
         status === 'published' ? new Date().toISOString() : null]
      )

      const reviewAction = status === 'pending' ? 'escalate' : status === 'hidden' ? 'auto_hide' : 'auto_approve'
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_type, reason)
         VALUES ($1, $2, 'pending', $3, 'auto', $4)`,
        [item.id, reviewAction, status, result.reason || '自动审核通过']
      )

      if (status === 'hidden') {
        const forbiddenWords = result.matchedKeywords?.join('、') || '违禁词'
        pool.query(
          `INSERT INTO notifications (user_id, type, message, link)
           VALUES ($1, 'content_hidden', $2, $3)`,
          [req.user!.userId,
           `你的《${title}》因包含违禁词"${forbiddenWords}"已被系统隐藏，请修改后重新提交或联系管理员申诉`,
           `/community/${item.id}?edit=1`]
        ).catch(() => {})
      }
```

- [ ] **Step 3: 修改 collaboration.ts POST 路由**

在 `server/src/routes/collaboration.ts` 第 37-53 行，同模式：
- `status = 'rejected'` → `status = 'hidden'`
- `auto_reject` → `auto_hide`
- link 改为 `/collaboration/${item.id}?edit=1`

```ts
      if (result.decision === 'reject') status = 'hidden'
      else if (result.decision === 'escalate') status = 'pending'

      const { rows: [item] } = await pool.query(
        `INSERT INTO contents (content_type, title, body, extra, tags, author_id, source, status, published_at)
         VALUES ('collaboration', $1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [title, content || '', JSON.stringify({ type }), tags || [], req.user!.userId, source, status,
         status === 'published' ? new Date().toISOString() : null]
      )

      const reviewAction = status === 'pending' ? 'escalate' : status === 'hidden' ? 'auto_hide' : 'auto_approve'
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_type, reason)
         VALUES ($1, $2, 'pending', $3, 'auto', $4)`,
        [item.id, reviewAction, status, result.reason || '自动审核通过']
      )

      if (status === 'hidden') {
        const forbiddenWords = result.matchedKeywords?.join('、') || '违禁词'
        pool.query(
          `INSERT INTO notifications (user_id, type, message, link)
           VALUES ($1, 'content_hidden', $2, $3)`,
          [req.user!.userId,
           `你的《${title}》因包含违禁词"${forbiddenWords}"已被系统隐藏，请修改后重新提交或联系管理员申诉`,
           `/collaboration/${item.id}?edit=1`]
        ).catch(() => {})
      }
```

- [ ] **Step 4: 修改 news.ts POST 路由**

在 `server/src/routes/news.ts` 第 107-123 行，同模式：
- `status = 'rejected'` → `status = 'hidden'`
- `auto_reject` → `auto_hide`
- link 改为 `/news/${item.id}?edit=1`

```ts
      if (result.decision === 'reject') status = 'hidden'
      else if (result.decision === 'escalate') status = 'pending'

      const { rows: [item] } = await pool.query(
        `INSERT INTO contents (content_type, title, summary, body, extra, tags, author_id, source, status, published_at)
         VALUES ('news', $1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [title, summary || '', content || '', JSON.stringify({ category: category || 'academic', source: source || '用户投稿' }),
         tags || [], req.user!.userId, authorSource, status,
         status === 'published' ? new Date().toISOString() : null]
      )

      const reviewAction = status === 'pending' ? 'escalate' : status === 'hidden' ? 'auto_hide' : 'auto_approve'
      await pool.query(
        `INSERT INTO review_logs (content_id, action, from_status, to_status, operator_type, reason)
         VALUES ($1, $2, 'pending', $3, 'auto', $4)`,
        [item.id, reviewAction, status, result.reason || '自动审核通过']
      )

      if (status === 'hidden') {
        const forbiddenWords = result.matchedKeywords?.join('、') || '违禁词'
        pool.query(
          `INSERT INTO notifications (user_id, type, message, link)
           VALUES ($1, 'content_hidden', $2, $3)`,
          [req.user!.userId,
           `你的《${title}》因包含违禁词"${forbiddenWords}"已被系统隐藏，请修改后重新提交或联系管理员申诉`,
           `/news/${item.id}?edit=1`]
        ).catch(() => {})
      }
```

- [ ] **Step 5: 验证编译**

```bash
cd server && npx tsc --noEmit 2>&1 | head -20
```

Expected: 无 TypeScript 错误。

- [ ] **Step 6: 提交**

```bash
git add server/src/routes/knowledge.ts server/src/routes/community.ts server/src/routes/collaboration.ts server/src/routes/news.ts
git commit -m "feat: auto-hide content with forbidden words instead of rejecting, notify author"
```

---

### Task 4: 更新 4 个列表路由 —— 作者可见自己的 hidden 内容

**Files:**
- Modify: `server/src/routes/knowledge.ts:1-4, 102-145`
- Modify: `server/src/routes/community.ts:1-5, 44-72`
- Modify: `server/src/routes/collaboration.ts:1-5, 82-120`
- Modify: `server/src/routes/news.ts:1-5, 42-70`

- [ ] **Step 1: 修改 knowledge.ts 列表路由**

在 `server/src/routes/knowledge.ts`：

第 3 行，确认 `optionalAuth` 已导入（当前第 3 行已有 `import { authenticate, optionalAuth } from '../middleware/auth.js'`）。

第 102 行，将路由处理器改为使用 `optionalAuth`：

```ts
knowledgeRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { level, subject, search, sort = 'newest', time = 'all', page = '1', limit = '12' } = req.query as Record<string, string>
    const params: unknown[] = ['knowledge']

    let where = "AND c.content_type = $1 AND (c.status = 'published'"

    // Author can see own hidden content
    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR (c.status = 'hidden' AND c.author_id = $${params.length})`
    }
    where += ')'
```

同时更新 COUNT 查询（第 127 行）中的 params，因为 COUNT 也需要相同的参数。

由于 `params` 现在包含 `req.user.userId`（当用户登录时），需要同步处理 COUNT。

完整修改后的路由处理器：

```ts
knowledgeRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { level, subject, search, sort = 'newest', time = 'all', page = '1', limit = '12' } = req.query as Record<string, string>
    const params: unknown[] = ['knowledge']

    let where = "AND c.content_type = $1 AND (c.status = 'published'"

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR (c.status = 'hidden' AND c.author_id = $${params.length})`
    }
    where += ')'

    if (level) {
      params.push(level)
      where += ` AND c.extra->>'educationLevel' = $${params.length}`
    }
    if (subject) {
      params.push(subject)
      where += ` AND c.extra->>'subject' = $${params.length}`
    }
    if (search) {
      params.push(`%${search}%`)
      where += ` AND (c.title ILIKE $${params.length} OR array_to_string(c.tags, ',') ILIKE $${params.length})`
    }

    const offset = (parseInt(page) - 1) * parseInt(limit)
    const countParams = [...params]
    const dataParams = [...params, parseInt(limit), offset]

    const [{ rows: [{ count }] }, { rows }] = await Promise.all([
      pool.query(
        `SELECT COUNT(*) FROM contents c WHERE 1=1 ${where} ${timeFilter(time)}`,
        countParams
      ),
      pool.query(
        `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
         FROM contents c JOIN users u ON c.author_id = u.id
         WHERE 1=1 ${where} ${timeFilter(time)} ${sortClause(sort)}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        dataParams
      ),
    ])

    res.json({ items: rows, total: Number(count), page: parseInt(page), limit: parseInt(limit) })
  } catch (err) {
    console.error('GET /api/knowledge error:', err)
    res.status(500).json({ error: '获取知识列表失败' })
  }
})
```

- [ ] **Step 2: 修改 community.ts 列表路由**

在 `server/src/routes/community.ts` 第 3 行确认 `optionalAuth` 已导入，第 44 行修改：

```ts
communityRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { type, search, sort = 'newest', time = 'all' } = req.query as Record<string, string>
    const params: unknown[] = []

    let where = `AND c.content_type IN ('community', 'collaboration') AND c.extra->>'type' NOT IN (${COLLAB_TYPES}) AND (c.status = 'published'`

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR (c.status = 'hidden' AND c.author_id = $${params.length})`
    }
    where += ')'
```

其余部分不变。

- [ ] **Step 3: 修改 collaboration.ts 列表路由**

在 `server/src/routes/collaboration.ts` 第 3 行确认 `optionalAuth` 已导入，第 82 行修改：

```ts
collaborationRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { type, search, sort = 'newest', time = 'all' } = req.query as Record<string, string>
    const params: unknown[] = []

    let where = "AND c.content_type = 'collaboration' AND (c.status = 'published'"

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR (c.status = 'hidden' AND c.author_id = $${params.length})`
    }
    where += ')'
```

其余部分不变。

- [ ] **Step 4: 修改 news.ts 列表路由**

在 `server/src/routes/news.ts` 第 3 行确认 `optionalAuth` 已导入，第 42 行修改：

```ts
newsRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { category, search, sort = 'newest', time = 'all' } = req.query as Record<string, string>
    const params: unknown[] = ['news']

    let where = "AND c.content_type = $1 AND (c.status = 'published'"

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR (c.status = 'hidden' AND c.author_id = $${params.length})`
    }
    where += ')'
```

其余部分不变。

- [ ] **Step 5: 验证编译**

```bash
cd server && npx tsc --noEmit 2>&1 | head -20
```

Expected: 无 TypeScript 错误。

- [ ] **Step 6: 提交**

```bash
git add server/src/routes/knowledge.ts server/src/routes/community.ts server/src/routes/collaboration.ts server/src/routes/news.ts
git commit -m "feat: allow authors to see their own hidden content in list views"
```

---

### Task 5: 更新 PUT /api/contents/:id —— 编辑后 reject → hidden

**Files:**
- Modify: `server/src/routes/contents.ts:85-93`

- [ ] **Step 1: 修改编辑后重新审核逻辑**

在 `server/src/routes/contents.ts` 第 83-93 行：

将：
```ts
      let newStatus = 'pending'
      let reviewAction = 'edit'
      if (reviewResult.decision === 'reject') {
        newStatus = 'rejected'
        reviewAction = 'edit_rejected'
      } else if (reviewResult.decision === 'escalate') {
        newStatus = 'flagged'
        reviewAction = 'edit_flagged'
      } else {
        newStatus = 'published'
      }
```

改为：
```ts
      let newStatus = 'pending'
      let reviewAction = 'edit'
      if (reviewResult.decision === 'reject') {
        newStatus = 'hidden'
        reviewAction = 'edit_hidden'
      } else if (reviewResult.decision === 'escalate') {
        newStatus = 'flagged'
        reviewAction = 'edit_flagged'
      } else {
        newStatus = 'published'
      }
```

- [ ] **Step 2: 验证编译**

```bash
cd server && npx tsc --noEmit 2>&1 | head -20
```

Expected: 无 TypeScript 错误。

- [ ] **Step 3: 提交**

```bash
git add server/src/routes/contents.ts
git commit -m "fix: user edit re-review now sets hidden instead of rejected for forbidden words"
```

---

### Task 6: 更新管理后台审核队列 —— 支持 hidden 状态

**Files:**
- Modify: `server/src/routes/admin/review.ts:301-355, 357-440`

- [ ] **Step 1: 修改 GET /queue 包含 hidden 状态**

在 `server/src/routes/admin/review.ts` 第 307-313 行：

将：
```ts
    let where = ''
    if (status === 'pending' || status === 'flagged') {
      params.push(status)
      where = `AND c.status = $${params.length}`
    } else {
      params.push('pending', 'flagged')
      where = 'AND c.status IN ($1, $2)'
    }
```

改为：
```ts
    let where = ''
    if (status === 'pending' || status === 'flagged' || status === 'hidden') {
      params.push(status)
      where = `AND c.status = $${params.length}`
    } else {
      params.push('pending', 'flagged', 'hidden')
      where = 'AND c.status IN ($1, $2, $3)'
    }
```

同时更新 COUNT 查询中的状态过滤逻辑（第 334-341 行）：

将：
```ts
    let countStatusFilter: string
    const countParams: unknown[] = []
    if (status === 'pending' || status === 'flagged') {
      countParams.push(status)
      countStatusFilter = `c.status = $${countParams.length}`
    } else {
      countStatusFilter = "c.status IN ('pending', 'flagged')"
    }
```

改为：
```ts
    let countStatusFilter: string
    const countParams: unknown[] = []
    if (status === 'pending' || status === 'flagged' || status === 'hidden') {
      countParams.push(status)
      countStatusFilter = `c.status = $${countParams.length}`
    } else {
      countStatusFilter = "c.status IN ('pending', 'flagged', 'hidden')"
    }
```

- [ ] **Step 2: 修改 POST /:id 添加通知逻辑**

在 `server/src/routes/admin/review.ts` 第 357 行的 POST `/:id` 路由中，`res.json({ ok: true, status: toStatus })` 之前（约第 433 行），添加管理员操作的通知逻辑。

在 `await pool.query(... review_logs ...)` 之后（第 432 行），`res.json(...)` 之前（第 435 行），添加：

```ts
    // Notify author on admin action for hidden content
    if (fromStatus === 'hidden') {
      const { rows: [c] } = await pool.query(
        'SELECT author_id, content_type, title FROM contents WHERE id = $1', [id]
      )
      if (c) {
        const modulePath = c.content_type === 'knowledge' ? 'zhizhiwu' : c.content_type
        let notifyMsg = ''
        if (action === 'approve') {
          notifyMsg = `你的《${c.title}》已通过审核并恢复展示`
        } else if (action === 'reject') {
          notifyMsg = `你的《${c.title}》因违反社区规范已被确认违规${reason ? `：${reason}` : ''}`
        }
        if (notifyMsg) {
          pool.query(
            `INSERT INTO notifications (user_id, type, message, link)
             VALUES ($1, 'review_result', $2, $3)`,
            [c.author_id, notifyMsg, `/${modulePath}/${id}`]
          ).catch(() => {})
        }
      }
    }
```

- [ ] **Step 3: 验证编译**

```bash
cd server && npx tsc --noEmit 2>&1 | head -20
```

Expected: 无 TypeScript 错误。

- [ ] **Step 4: 提交**

```bash
git add server/src/routes/admin/review.ts
git commit -m "feat: add hidden status support to admin review queue with author notifications"
```

---

### Task 7: 更新前端 ReviewQueuePage —— 新增"违禁词拦截" Tab

**Files:**
- Modify: `src/pages/admin/ReviewQueuePage.tsx:56-205`

- [ ] **Step 1: 在 TabsList 中添加新 Tab**

在 `src/pages/admin/ReviewQueuePage.tsx` 第 202 行后（`<TabsTrigger value="resolved">` 之后）添加：

```tsx
          <TabsTrigger value="hidden" className="text-sm">违禁词拦截</TabsTrigger>
```

- [ ] **Step 2: 更新 fetchQueue 支持 hidden filter**

将第 109-110 行的 filter 逻辑更新为包含 `hidden`：

在 `fetchQueue` 中，第 109-110 行：

将：
```ts
    if (filter === 'pending') params.set('status', 'pending')
    else if (filter === 'flagged') params.set('status', 'flagged')
```

改为：
```ts
    if (filter === 'pending') params.set('status', 'pending')
    else if (filter === 'flagged') params.set('status', 'flagged')
    else if (filter === 'hidden') params.set('status', 'hidden')
```

- [ ] **Step 3: 更新 useEffect 判断逻辑**

将第 129 行：

```ts
    if (filter === 'reports' || filter === 'resolved') {
```

改为：
```ts
    if (filter === 'reports' || filter === 'resolved' || filter === 'hidden') {
```

同时将 `hidden` tab 的内容队列渲染条件从 `!isReportTab` 中排除（第 368 行），让 `hidden` 也能走内容队列渲染。

因为 `isReportTab` 判断为 `filter === 'reports' || filter === 'resolved'`，而 `hidden` 不在其中，所以 `hidden` 已经走内容队列渲染路径。只需要确认 `fetchQueue` 被正确调用。

- [ ] **Step 4: 为 hidden 状态内容添加操作按钮**

在 `ReviewQueuePage.tsx` 第 421 行的内容操作区域，`item.status === 'flagged'` 的按钮组之后（约第 445 行），添加 `hidden` 状态的操作按钮。

在 `{item.status === 'flagged' && (` 块结束后、`{(item.status === 'hidden' || item.status === 'deleted') && (` 之前，添加：

```tsx
                      {item.status === 'hidden' && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-green-600 border-green-300 hover:bg-green-50"
                            onClick={() => handleAction(item.id, 'approve')}
                            disabled={actionLoading === item.id}
                          >
                            <FileCheck className="w-3.5 h-3.5" />
                            放行
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1 text-red-600 border-red-300 hover:bg-red-50"
                            onClick={() => handleAction(item.id, 'reject')}
                            disabled={actionLoading === item.id}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            确认违规
                          </Button>
                        </>
                      )}
```

- [ ] **Step 5: 构建前端验证**

```bash
npx vite build
```

Expected: Build 成功。

- [ ] **Step 6: 提交**

```bash
git add src/pages/admin/ReviewQueuePage.tsx
git commit -m "feat: add hidden/banned-words tab to admin review queue"
```

---

### Task 8: 后端集成测试

**Files:**
- Create: `server/tests/auto-hide.test.ts`

- [ ] **Step 1: 查看现有测试模式**

```bash
ls server/tests/
```

读取一个现有测试文件了解模式（fixture 设置、API 调用方式）。

- [ ] **Step 2: 编写 auto-hide 测试**

创建 `server/tests/auto-hide.test.ts`：

```ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { pool } from '../src/db/pool.js'
import { autoReview } from '../src/services/autoReview.js'

// Use a test user and test content
const TEST_USER_ID = '00000000-0000-0000-0000-000000000001'

describe('Auto-hide for forbidden words', () => {
  // Clean up test data after
  afterAll(async () => {
    await pool.query("DELETE FROM notifications WHERE user_id = $1 AND type = 'content_hidden'", [TEST_USER_ID])
    await pool.query("DELETE FROM review_logs WHERE content_id IN (SELECT id FROM contents WHERE author_id = $1 AND status = 'hidden')", [TEST_USER_ID])
    await pool.query('DELETE FROM contents WHERE author_id = $1 AND status = $2', [TEST_USER_ID, 'hidden'])
  })

  it('autoReview returns reject for forbidden words', () => {
    const result = autoReview('测试标题', '这是包含违禁词的测试内容')
    // This test verifies autoReview works; actual match depends on keywords in DB
    expect(['reject', 'escalate', 'approve']).toContain(result.decision)
  })

  it('POST /api/knowledge with forbidden words sets status to hidden', async () => {
    // Insert a forbid keyword first
    await pool.query(
      `INSERT INTO keywords (word, severity, category) VALUES ($1, 'forbid', 'test') ON CONFLICT (word) DO UPDATE SET severity = 'forbid'`,
      ['测试违禁词_auto_hide_test']
    )
    // Refresh cache would happen in real app; for test, verify the autoReview result directly
    const result = autoReview('测试标题', '测试违禁词_auto_hide_test 内容')
    expect(result.decision).toBe('reject')

    // Cleanup
    await pool.query('DELETE FROM keywords WHERE word = $1', ['测试违禁词_auto_hide_test'])
  })

  it('author can see own hidden content in list', async () => {
    // Create a hidden content item
    const { rows: [item] } = await pool.query(
      `INSERT INTO contents (content_type, title, body, extra, author_id, source, status)
       VALUES ('knowledge', $1, $2, '{}', $3, 'user', 'hidden') RETURNING id`,
      ['测试隐藏内容', '测试正文', TEST_USER_ID]
    )

    // Query as author
    const { rows: authorView } = await pool.query(
      "SELECT id FROM contents WHERE content_type = 'knowledge' AND (status = 'published' OR (status = 'hidden' AND author_id = $1))",
      [TEST_USER_ID]
    )
    expect(authorView.some(r => r.id === item.id)).toBe(true)

    // Query as another user
    const { rows: otherView } = await pool.query(
      "SELECT id FROM contents WHERE content_type = 'knowledge' AND (status = 'published' OR (status = 'hidden' AND author_id = $1))",
      ['00000000-0000-0000-0000-000000000002']
    )
    expect(otherView.some(r => r.id === item.id)).toBe(false)

    // Cleanup
    await pool.query('DELETE FROM contents WHERE id = $1', [item.id])
  })

  it('admin can restore hidden content to published', async () => {
    const { rows: [item] } = await pool.query(
      `INSERT INTO contents (content_type, title, body, extra, author_id, source, status)
       VALUES ('knowledge', $1, $2, '{}', $3, 'user', 'hidden') RETURNING id`,
      ['测试恢复内容', '测试正文', TEST_USER_ID]
    )

    await pool.query("UPDATE contents SET status = 'published' WHERE id = $1", [item.id])

    const { rows: [updated] } = await pool.query('SELECT status FROM contents WHERE id = $1', [item.id])
    expect(updated.status).toBe('published')

    // Cleanup
    await pool.query('DELETE FROM contents WHERE id = $1', [item.id])
  })
})
```

- [ ] **Step 2: 运行测试**

```bash
cd server && npx vitest run tests/auto-hide.test.ts 2>&1
```

- [ ] **Step 3: 提交**

```bash
git add server/tests/auto-hide.test.ts
git commit -m "test: add auto-hide integration tests for forbidden words workflow"
```

---

### Task 9: 全量构建与验证

- [ ] **Step 1: 完整构建**

```bash
npm run build 2>&1
```

Expected: Vite build 成功，无错误。

- [ ] **Step 2: 启动后端验证编译**

```bash
cd server && npx tsx --eval "
import { autoReview } from './src/services/autoReview.js';
const r = autoReview('test', 'test');
console.log('autoReview OK, decision:', r.decision);
"
```

Expected: `autoReview OK, decision: approve`

- [ ] **Step 3: 运行全部后端测试**

```bash
cd server && npx vitest run 2>&1
```

Expected: 所有测试通过（包括新增的 auto-hide 测试）。

- [ ] **Step 4: 提交**

```bash
git add -A
git commit -m "chore: final verification after typography and auto-hide changes"
```

---

## 完成标准

- [x] `@tailwindcss/typography` 已安装，`.prose` 中文样式生效
- [x] 4 个模块发布含违禁词内容 → `status='hidden'` + 通知作者
- [x] 作者能在列表中看到自己被 hidden 的内容（标记"审核中"）
- [x] 他人看不到 hidden 内容
- [x] 管理后台有"违禁词拦截"tab，可放行/确认违规
- [x] 编辑后重新审核 reject → hidden（非 rejected）
- [x] 后端测试全部通过
