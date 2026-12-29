# 汇知网 (HuiZhiWang) - Claude Code 项目指南

## 项目概述

汇知网是一个知识分享社区平台，包含 4 个内容模块 + 后端 API + 爬虫 + 自动审核 + 管理后台。

## 技术栈

- **前端**: Vite 8 + React 19 + TypeScript 6 + Tailwind CSS 4 + shadcn/ui + Zustand + React Router 7
- **后端**: Express 4 + TypeScript 5.5 + `tsx watch` (无需构建步骤) + PostgreSQL (Neon 云数据库)
- **测试**: Vitest (后端单元/集成测试), Playwright (E2E)

## 启动方式

```bash
# 同时启动前后端
npm run dev:full
# 或者分别启动
npm run dev           # Vite → localhost:5173
npm run dev:server    # Express → localhost:3001
```

Vite 代理 `/api` → `http://localhost:3001`。前端请求 `/api/*` 会自动转发。

## 目录结构

```
jiajiao/
  src/                    # React 前端
    pages/                # 16 个页面组件
      admin/              # 管理后台 (审核队列、关键词、禁止项)
    components/ui/        # shadcn/ui 组件
    store/                # Zustand store (auth, knowledge)
    types/                # TypeScript 类型定义
  server/                 # Express 后端
    src/
      routes/             # 18 个路由文件
        admin/            # 管理后台 API
      services/           # autoReview (审核引擎), categorizer
      crawlers/           # arXiv, Semantic Scholar, RSS 爬虫
      db/                 # pg Pool, migration, seed
      middleware/         # auth (JWT), admin (角色检查)
  docs/sessions/          # 会话日志
```

## 4 个内容模块

| 模块 | 前端路由 | 后端路由 | content_type |
|------|---------|---------|-------------|
| 知无涯 (知识) | `/zhizhiwu` | `/api/knowledge` | `knowledge` |
| 社区 | `/community` | `/api/community` | `community` |
| 协作 | `/collaboration` | `/api/collaboration` | `collaboration` |
| 资讯 | `/news` | `/api/news` | `news` |

## 数据库

统一内容表 `contents`（JSONB `extra` 存储模块特定字段），Neon 云 PostgreSQL。

## 关键架构决策

1. **Monorepo**: `server/` 和 `src/` 同级
2. **零前端改动切换后端**: Vite 代理 `/api` 到 Express，前端 fetch 路径不变
3. **全局 fetch 重写**: `src/main.tsx` 自动为 `/api` 请求附加 JWT Authorization header
4. **MSW 离线开发**: 设置 `VITE_USE_REAL_API` 环境变量切换真实 API / Mock
5. **审核引擎**: 关键词缓存 + 决策矩阵 (forbid/escalate/approve)

## ⚠️ 常见坑点 (已知问题及修复)

### 1. Promise.all 没有 .catch() —— 页面沉默失败
**症状**: 页面永远显示 loading skeleton，没有报错
**根因**: `Promise.all([...]).then(...)` 没有 `.catch()`，一个 API 失败整个 Promise 链沉默
**修复**: 所有页面的 Promise.all 必须加 `.catch(err => console.error(...))` + `.finally(() => setLoading(false))`
**影响文件**: CommunityPage, CollaborationPage, NewsPage, ProfilePage, MessagesPage, ChatPage

### 2. API 字段名不匹配 (body vs content)
**症状**: ErrorBoundary 显示 "页面出错了"
**根因**: 后端 SQL 返回 `c.body`，前端 TypeScript 类型期望 `content`
**修复**: 所有后端路由 SQL 中 `c.body → c.body AS "content"` (6个文件)
**影响文件**: community.ts, collaboration.ts, knowledge.ts, news.ts, search.ts, admin/review.ts

### 3. extra JSONB 字段未提取到顶层级
**症状**: `item.category` 为 undefined → `CATEGORY_ICONS[undefined]` → `<undefined />` → React 崩溃
**修复**: 后端 SQL 添加 `c.extra->>'category' AS category`，前端 IIFE 加 null 检查
**影响文件**: news.ts (category 提取), NewsPage.tsx (null 检查)

### 4. MessagesPage lastMessage 可能为 null
**症状**: `conv.lastMessage.createdAt` → 空指针异常
**修复**: `conv.lastMessage?.createdAt` 和 `conv.lastMessage?.content || ''`

### 5. 搜索 SQL 参数错位
**症状**: 搜索返回 0 结果
**根因**: `$1` 同时用于 status 过滤和搜索查询
**修复**: status 硬编码为 `'published'`，参数数组从 query 开始

### 6. Vite 必须从项目根目录启动
**症状**: localhost:5173 返回 404 或空页面
**根因**: Vite 从 `server/` 子目录启动，找不到 `index.html`
**修复**: 始终从 `d:/jiajiao/` 启动 Vite

## 待办事项

- [x] 创建好友系统前端页面 (FriendsPage.tsx) — 已完成
- [x] 详情页的举报/申诉功能 — 4个DetailPage均已添加 ReportButton + AppealButton
- [x] ProfilePage 的编辑资料功能 — 已链接到 /settings
- [x] 编写后端集成测试 (审核→举报→申诉全链路) — 27个测试通过
- [x] 为所有 Promise.all 调用添加统一错误处理 hook — 所有页面已有 .catch()，新增 useParallelFetch hook
- [ ] **短信验证码集成** — 当前为内存模拟，需接入阿里云/腾讯云短信服务（详见 memory/sms-verification-todo.md）
