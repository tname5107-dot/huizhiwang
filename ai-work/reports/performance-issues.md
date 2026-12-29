# 性能问题

## Finding: 全局 fetch override 在 401 时清除错误的 storage key

**Severity**: Medium

**Location**: `src/main.tsx:38-41`

**What I observed**:
```ts
if (res.status === 401 && urlStr.startsWith('/api/') && !urlStr.includes('/api/auth/me')) {
  localStorage.removeItem('auth-storage')
  window.dispatchEvent(new CustomEvent('auth:expired'))
}
```
这里移除了 `auth-storage`，但 authStore 使用的是 `auth-storage` 作为 persist 存储键。然而，如果用户使用的是 cookie 认证（httpOnly），localStorage 中可能没有 token，但 Zustand persist 仍然会将用户状态存储在 `auth-storage` 中。

更关键的问题是：`auth-storage` 被移除后，页面不会自动刷新或重定向，用户可能继续看到"已登录"的 UI 状态，直到手动刷新。

**Why it matters**:
- 401 后 UI 状态与认证状态不一致
- 用户可能尝试执行需要认证的操作而持续失败
- 体验不流畅，需要手动刷新才能恢复

**Suggested approach** (do NOT implement):
在 `auth:expired` 事件监听器中（应在 AppLayout 或 authStore 中）自动重定向到登录页：
```ts
useEffect(() => {
  const handler = () => {
    logout()
    window.location.href = '/login'
  }
  window.addEventListener('auth:expired', handler)
  return () => window.removeEventListener('auth:expired', handler)
}, [logout])
```

---

## Finding: 宣纸纹理使用 fixed 伪元素可能影响滚动性能

**Severity**: Low

**Location**: `src/index.css:185-207`

**What I observed**:
```css
body::before, body::after {
  content: '';
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  /* SVG noise texture */
}
```

整个页面使用两个 fixed 伪元素叠加 SVG noise 纹理来模拟宣纸效果。虽然设置了 `pointer-events: none`，但 fixed 定位的元素会在每次滚动时触发重绘。

**Why it matters**:
- 在低端设备或大量 DOM 元素的页面上，滚动性能可能受影响
- 两个全屏伪元素增加了合成层数量

**Suggested approach** (do NOT implement):
1. 将纹理应用到 `html` 而非 `body`，减少一层合成
2. 考虑使用 `will-change: transform` 或 `transform: translateZ(0)` 将伪元素提升到独立合成层
3. 或者使用 CSS `background-attachment: fixed` 替代伪元素方案
4. 在移动端考虑降低纹理复杂度或完全禁用

---

## Finding: 数据获取模式不一致，部分页面缺少错误处理

**Severity**: High

**Location**: `src/pages/HomePage.tsx`, `src/pages/UserProfilePage.tsx`

**What I observed**:
项目中同时存在多种数据获取方式：
1. **自定义 Hook 方式**：`HomePage` 使用 `useFetch(url)`
2. **内联 fetch + useCallback**：`CommunityPage`、`NewsPage`、`CollaborationPage` 使用内联 `fetchData`
3. **直接 fetch**：`ProfilePage` 在 `useEffect` 中直接 `Promise.all([...])`
4. **Store 方式**：`KnowledgePage` 使用 `useKnowledgeStore`

`HomePage.tsx` 中的 `/api/stats` 和 `/api/announcements` fetch 缺少 `.catch()` 处理。`UserProfilePage.tsx` 中的用户数据 fetch 也缺少错误处理。

**Why it matters**:
- 错误处理不一致导致部分页面失败时用户体验差
- 新开发者不知道应该使用哪种模式
- 缺少统一的 loading/error 状态管理

**Suggested approach** (do NOT implement):
1. 统一使用 `useFetch` 或 `useParallelFetch` 自定义 Hook
2. 为所有数据获取添加统一的错误边界和重试机制
3. 在 `useFetch` 中内置错误处理和自动重试

---

## Finding: 缺少请求去重和缓存机制

**Severity**: Medium

**Location**: 全局

**What I observed**:
项目中没有使用 React Query / SWR / TanStack Query 等数据获取库，也没有实现请求去重和缓存。每次组件挂载都会重新发起请求，即使用户在短时间内多次访问同一页面。

**Why it matters**:
- 重复请求浪费带宽和服务器资源
- 页面切换时数据需要重新加载，用户体验不佳
- 没有后台自动刷新机制，数据可能过时

**Suggested approach** (do NOT implement):
1. 引入 TanStack Query (React Query) 替代自定义 useFetch
2. 或至少实现一个简单的请求缓存层，缓存 GET 请求结果 5-60 秒
3. 为列表数据实现分页缓存

---

## Finding: 图片和文件缺少优化策略

**Severity**: Medium

**Location**: `server/src/routes/files.ts`, 前端图片展示组件

**What I observed**:
- 文件上传后似乎没有生成缩略图或不同尺寸版本
- 前端直接展示原始图片，没有懒加载或响应式图片处理
- 没有 CDN 或对象存储（如 S3/R2）集成，文件直接从服务器提供

**Why it matters**:
- 大图片直接加载会显著影响页面加载时间
- 没有懒加载导致首屏加载大量不必要的图片
- 服务器带宽和存储压力随用户增长而增加

**Suggested approach** (do NOT implement):
1. 上传图片时生成多尺寸缩略图（thumbnail/web/large）
2. 前端使用 `loading="lazy"` 和 `decoding="async"` 属性
3. 考虑集成 Cloudflare R2 / AWS S3 + CDN 进行文件托管
4. 使用 `<picture>` 标签提供响应式图片
