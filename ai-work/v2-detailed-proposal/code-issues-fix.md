# 代码问题修复详情（第二版·详细方案）

> 汇知网代码审查发现的问题及修复建议。
> **AI 只能审查分析，不能修改项目代码。**

---

## 🔴 高优先级问题（5项）

### 1. 验证码冷却逻辑 Bug

**文件**：`server/src/services/verificationCode.ts:28`

**问题**：
```ts
if (existing && Date.now() - existing.expiresAt + 5 * 60 * 1000 < 60_000) {
  return { error: '请60秒后再试' }
}
```
冷却检查基于 `expiresAt`（过期时间）而非发送时间，逻辑有误。

**修复方向**：
```ts
interface CodeEntry {
  code: string
  createdAt: number  // 新增：发送时间
  expiresAt: number
  attempts: number
}

// 冷却检查改为基于 createdAt
if (existing && Date.now() - existing.createdAt < 60_000) {
  return { error: '请60秒后再试' }
}
```

---

### 2. 验证码仅内存存储

**文件**：`server/src/services/verificationCode.ts:7-8`

**问题**：
```ts
const codes = new Map<string, CodeEntry>()
const dailyCounts = new Map<string, number>()
```
服务重启失效，无法水平扩展。

**修复方向**：
- 迁移到 Redis（推荐）：使用 `SET key value EX 300`
- 或迁移到 PostgreSQL：创建 `verification_codes` 表，带 TTL
- 或添加定时清理：
```ts
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of codes) {
    if (now > entry.expiresAt) codes.delete(key)
  }
}, 60_000)
```

---

### 3. 密码最小长度仅4位

**文件**：`server/src/routes/auth.ts`

**问题**：密码最小长度 4 位，不符合安全标准。

**修复方向**：
- 后端：最小长度提高到 8 位，要求包含字母+数字
- 前端：同步增加相同验证规则，即时反馈

---

### 4. 列表页代码高度重复

**文件**：`CommunityPage.tsx`, `NewsPage.tsx`, `CollaborationPage.tsx`

**问题**：搜索框、筛选器、fetch 逻辑、loading 状态大量重复。

**修复方向**：
```ts
// 提取通用 Hook
function useContentList(contentType: string) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  // ... fetch, filter, sort, pagination 逻辑
  return { items, loading, error, refetch }
}
```

---

### 5. 数据获取模式不一致

**文件**：`HomePage.tsx`, `UserProfilePage.tsx`

**问题**：有的用 `useFetch`，有的内联 fetch，有的直接 Promise.all，缺少统一错误处理。

**修复方向**：
- 统一使用 `useFetch` 或 `useParallelFetch`
- 内置错误处理和自动重试

---

## 🟡 中优先级问题（12项）

| # | 问题 | 文件 | 修复方向 |
|---|------|------|---------|
| 6 | Store命名不匹配 | `src/store/knowledgeStore.ts` | 拆分为 `knowledgeStore.ts` + `communityStore.ts` |
| 7 | 类型文件过大(343行) | `src/types/index.ts` | 按领域拆分为 `user.ts`/`content.ts`/`message.ts` 等 |
| 8 | useMutation不完整 | `src/hooks/useMutation.ts` | 支持参数传递和错误回调 |
| 9 | 大文件需拆分 | `ReviewQueuePage.tsx`(518行) | 拆分为子组件 |
| 10 | JWT无Refresh Token | `server/src/middleware/auth.ts` | 实现双Token机制 |
| 11 | DB连接池无重连 | `server/src/db/pool.ts` | 添加指数退避重连 |
| 12 | 缺少CSRF保护 | `server/src/app.ts` | 添加CSRF Token验证 |
| 13 | 点赞非原子性 | `server/src/routes/knowledge.ts` | 使用数据库事务 |
| 14 | ErrorBoundary缺上报 | `src/components/layout/ErrorBoundary.tsx` | 添加 `componentDidCatch` |
| 15 | 搜索缺防抖 | `src/components/layout/Header.tsx` | 添加 300ms debounce |
| 16 | 缺参数校验框架 | `server/src/routes/*.ts` | 引入 Zod |

---

## 🟢 视觉设计问题（4项核心）

| # | 问题 | 修复方向 |
|---|------|---------|
| 17 | Hero区域文字与背景对比度不足 | 添加渐变遮罩 `linear-gradient(to top, rgba(255,255,255,0.9), transparent)` |
| 18 | 搜索框半透明背景与背景图融合 | 改用 `bg-card/95` 或 `bg-white/90` |
| 19 | 搜索页浓墨区域与文字重叠 | 添加文字背景层 `bg-card/90 backdrop-blur-sm` |
| 20 | 分类标签栏缺乏区分度 | 标签栏加容器背景 `bg-card/80 backdrop-blur-sm` |

---

## 修复优先级建议

```
第一阶段（安全）: 问题 1, 2, 3
第二阶段（质量）: 问题 4, 5, 6, 7, 8
第三阶段（架构）: 问题 9, 10, 11, 12, 16
第四阶段（体验）: 问题 13, 14, 15, 17-20
```

---

*本方案由 AI 审查助手生成，供开发参考。*
