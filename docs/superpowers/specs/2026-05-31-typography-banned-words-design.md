# 排版优化 & 违禁词自动隐藏 - 设计文档

Date: 2026-05-31

## 1. 排版优化

### 方案

安装 `@tailwindcss/typography` 插件，在 `src/index.css` 中配置中文阅读优化的 `.prose` 样式。

### CSS 改动 (`src/index.css`)

```css
@import "tailwindcss";
@plugin "@tailwindcss/typography";

.prose {
  --tw-prose-body: var(--color-foreground);
  --tw-prose-headings: var(--color-foreground);
  --tw-prose-links: var(--color-primary);
  --tw-prose-bold: var(--color-foreground);
  max-width: none;

  p {
    text-indent: 2em;        /* 首行缩进 */
    line-height: 1.85;       /* 中文舒适行距 */
    margin-bottom: 0.75em;   /* 段间距 */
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

### 范围

| 位置 | 处理 |
|------|------|
| 4 个详情页正文 | 已有 `prose` 类，自动生效 |
| 管理后台审核队列展开内容 | 已有 `prose prose-sm`，自动生效 |
| 列表页卡片摘要 | 不加 `prose`，用 `leading-relaxed` + `line-clamp` |

### 依赖

```bash
npm install @tailwindcss/typography
```

### 验证

打开任意详情页，肉眼检查：首行缩进 2 字符、行距 1.85、标题衬线体无缩进、段落间距均匀。

---

## 2. 违禁词自动隐藏流程

### 新流程

```
用户发布内容
    │
    ▼
autoReview(title, body)
    │
    ├─ approve  → status='published'（不变）
    ├─ escalate → status='pending'（不变，进审核队列）
    └─ reject   → status='hidden'（新）
        │
        ├─ INSERT review_log (action='auto_hide', reason=命中关键词)
        ├─ INSERT notification (type='content_hidden', 告知作者)
        └─ 列表仅作者本人可见（标记"审核中"）
```

### 后端改动（4 个发布路由）

`server/src/routes/knowledge.ts`, `community.ts`, `collaboration.ts`, `news.ts`：

- `result.decision === 'reject'` 分支：`status = 'hidden'`（原 `'rejected'`）
- 新增：调用通知创建函数，通知作者

### 列表查询改动

4 个模块的 GET list 路由：
```sql
WHERE status = 'published'
   OR (status = 'hidden' AND author_id = $<currentUserId>)
```

### 编辑后重新审核

`PUT /api/contents/:id` 已有 autoReview 调用。`reject` → `hidden` 与 POST 一致。

### 通知创建方式

两种路径：

1. **自动隐藏通知**：发布路由中直接 `db.query('INSERT INTO notifications ...')`，不发起 HTTP 请求。因为发布路由已有 db 连接，直接写入即可。
2. **管理员自定义通知**：通过 `POST /api/notifications` 端点（admin 路由中调用），用于"要求修改"场景。

### 通知 API（新增）

`server/src/routes/notifications.ts` 新增：

```ts
router.post('/', auth, (req, res) => {
  const { type, message, link, userId } = req.body
  const result = await db.query(
    `INSERT INTO notifications (user_id, type, message, link)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [userId, type, message, link]
  )
  res.json(result.rows[0])
})
```

自动隐藏通知内容示例：
> 你的《{title}》因包含违禁词"{word}"已被系统隐藏，请修改后重新提交或联系管理员申诉

### 发布成功提示

前端 4 个发布页面：当返回 `status='hidden'` 时，提示"内容已提交，因包含敏感词需审核后显示"。

---

## 3. 管理后台改动

### 审核队列新 Tab

`server/src/routes/admin/review.ts`：
- `GET /queue` 查询增加 `status='hidden'`
- 新增 `POST /:id/notify` —— 管理员发自定义通知给作者

### 前端 `ReviewQueuePage.tsx`

- Tabs 新增 **"违禁词拦截"**
- `hidden` 状态内容显示操作按钮：确认违规、放行、要求修改

### 管理员对 hidden 内容的操作

| 操作 | 新状态 | 通知作者 |
|------|--------|---------|
| 确认违规 | `rejected` | "你的内容《X》被确认违规" |
| 放行 | `published` | "你的内容《X》已通过审核" |
| 要求修改 | 保持 `hidden` | 管理员备注内容 |

---

## 4. 文件改动清单

| # | 文件 | 改动 |
|---|------|------|
| 1 | `package.json` | 新增 `@tailwindcss/typography` 依赖 |
| 2 | `src/index.css` | 添加 plugin + 中文 `.prose` 样式 |
| 3 | `server/src/routes/knowledge.ts` | `reject`→`hidden`，添加通知 |
| 4 | `server/src/routes/community.ts` | 同上 |
| 5 | `server/src/routes/collaboration.ts` | 同上 |
| 6 | `server/src/routes/news.ts` | 同上 |
| 7 | `server/src/routes/notifications.ts` | 新增 `POST /` 创建通知 |
| 8 | `server/src/routes/admin/review.ts` | 队列查 `hidden`，新增 notify action |
| 9 | `src/pages/admin/ReviewQueuePage.tsx` | 新增"违禁词拦截"tab |

---

## 5. 测试策略

### 后端测试（Vitest）

- POST 发布 forbid 命中 → `status='hidden'` + 通知已创建（**新增**）
- POST 发布 suspect 命中 → `status='pending'`（已有）
- PUT 编辑后不再命中 forbid → `status='published'`（**新增**）
- 作者可见自己 hidden 内容，他人不可见（**新增**）
- 管理员 confirm → `status='rejected'` + 通知作者（**新增**）
- 管理员 approve → `status='published'` + 通知作者（**新增**）

### 排版验证（手动）

4 个模块各打开一篇详情页，确认首行缩进 2 字符、行距舒适、标题无缩进。

---

## 6. 不做

- 评论排版（评论是简单文本，不需首行缩进）
- 关键词/禁止项的增删改管理（已有 admin 路由）
- 举报流程改动
