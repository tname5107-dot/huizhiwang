# 代码质量问题

## Finding: Store 文件命名与内容不匹配

**Severity**: Medium

**Location**: `src/store/knowledgeStore.ts:34`

**What I observed**:
文件名为 `knowledgeStore.ts`，但内部同时定义了 `useKnowledgeStore` 和 `useCommunityStore` 两个独立的 Zustand store。这种命名与内容的不匹配会导致开发者难以快速定位代码，违反单一职责原则。

**Why it matters**:
- 增加代码维护成本，新开发者会困惑为什么社区相关的状态在 knowledgeStore 里
- 两个 store 之间没有共享逻辑，完全可以独立成文件
- 随着项目增长，文件会变得更加臃肿

**Suggested approach** (do NOT implement):
将文件拆分为两个独立文件：
- `src/store/knowledgeStore.ts` — 仅保留 `useKnowledgeStore`
- `src/store/communityStore.ts` — 将 `useCommunityStore` 迁移至此

---

## Finding: 导出风格不一致

**Severity**: Low

**Location**: `src/App.tsx:20-23`

**What I observed**:
项目中大部分页面组件使用命名导出（`export function HomePage()`），但以下页面使用默认导出：
- `UserProfilePage`（`src/pages/UserProfilePage.tsx`）
- `SettingsPage`（`src/pages/SettingsPage.tsx`）
- `ForgotPasswordPage`（`src/pages/ForgotPasswordPage.tsx`）
- `ResetPasswordPage`（`src/pages/ResetPasswordPage.tsx`）

App.tsx 中因此混用了两种导入风格：
```tsx
import { HomePage } from '@/pages/HomePage'   // 命名导出
import UserProfilePage from '@/pages/UserProfilePage'  // 默认导出
```

**Why it matters**:
- 命名导出更利于 IDE 自动导入和 Tree Shaking
- 混合风格增加代码阅读负担
- 默认导出重命名时缺乏编辑器支持

**Suggested approach** (do NOT implement):
统一所有页面组件为命名导出，修改上述 4 个文件为 `export function ComponentName()` 形式，并同步更新 App.tsx 的导入语句。

---

## Finding: 类型定义文件过于庞大

**Severity**: Medium

**Location**: `src/types/index.ts`（343 行）

**What I observed**:
所有 TypeScript 类型定义集中在一个文件中，包括：
- User 相关类型（User, FollowUser, BlockedUser, MutedUser, LoginHistoryEntry）
- ContentStatus 及颜色/标签映射常量
- EducationLevel 及学科映射
- KnowledgeItem, Comment
- CommunityPost（被 Community 和 Collaboration 共用）
- Message, Conversation, FriendRequest, Notification
- Report, Appeal
- TrendingTopic, ReputationEntry, ActiveUserEntry
- NewsItem

此外，`ReviewQueuePage.tsx` 中内联定义了 `QueueItem` 和 `ReportItem` 接口；`UserProfilePage.tsx` 中内联定义了 `ProfileData` 接口。

**Why it matters**:
- 单文件过大导致合并冲突概率增加
- 不同领域的类型耦合在一起，不利于模块化
- 内联类型定义无法在项目中复用

**Suggested approach** (do NOT implement):
按领域拆分为多个类型文件：
- `src/types/user.ts` — User, FollowUser, BlockedUser, MutedUser 等
- `src/types/content.ts` — KnowledgeItem, CommunityPost, NewsItem, ContentStatus 等
- `src/types/message.ts` — Message, Conversation, Notification 等
- `src/types/report.ts` — Report, Appeal
- `src/types/index.ts` — 重新导出所有类型，保持向后兼容

---

## Finding: useMutation Hook 功能不完整

**Severity**: Medium

**Location**: `src/hooks/useMutation.ts`

**What I observed**:
当前 `useMutation` 实现仅 20 行，存在以下问题：
1. `fn` 参数不接受任何输入，实用性有限
2. 缺少错误状态返回（`error`）
3. 缺少 `onSuccess` / `onError` 回调支持
4. 没有返回值缓存或重试机制

```ts
export function useMutation<T>(fn: () => Promise<T>) {
  // fn 不接受参数，调用方式受限
  const mutate = useCallback(async () => {
    // 没有 error 状态管理
    // 没有 onSuccess/onError 回调
  }, [loading])
  return { loading, mutate }  // 缺少 error
}
```

**Why it matters**:
- 实际业务中 mutation 通常需要传入参数（如 `mutate({ id: 1, content: '...' })`）
- 调用方无法获知错误信息，只能依赖 try/catch
- 与 React Query / SWR 等成熟库的行为差异大，增加心智负担

**Suggested approach** (do NOT implement):
增强 Hook 签名以支持参数传递和错误处理：
```ts
export function useMutation<TData, TVariables = void>(
  fn: (vars: TVariables) => Promise<TData>,
  options?: { onSuccess?: (data: TData) => void; onError?: (err: Error) => void }
)
```

---

## Finding: 列表页代码高度重复

**Severity**: High

**Location**: `src/pages/CommunityPage.tsx`, `src/pages/NewsPage.tsx`, `src/pages/CollaborationPage.tsx`

**What I observed**:
三个列表页面存在大量重复代码模式：
- 相同的搜索框布局（Input + Search icon）
- 相同的排序/时间筛选 Select 组件
- 相同的 `fetchData` useCallback 模式
- 相同的 loading/error/empty 状态处理
- 相同的 `ListItemCard` + `ContentMenu` + `AuthorLine` + `StatsLine` 组合

**Why it matters**:
- 修改一个通用逻辑需要在多个文件中同步修改
- 新增列表页时需要复制粘贴大量代码
- 容易引入不一致的 bug

**Suggested approach** (do NOT implement):
提取通用逻辑：
1. 创建 `useContentList` 自定义 Hook，封装 fetch、filter、sort、pagination 逻辑
2. 创建 `ContentListPage` 布局组件，接收 `contentType` 和 `renderItem` 作为 props
3. 或者使用 Higher-Order Component 模式封装列表页公共逻辑

---

## Finding: 大文件需要拆分

**Severity**: Medium

**Location**: 
- `src/pages/admin/ReviewQueuePage.tsx`（518 行）
- `src/pages/SettingsPage.tsx`（533 行）
- `src/pages/ProfilePage.tsx`（348 行）
- `src/components/layout/Header.tsx`（242 行）

**What I observed**:
- `ReviewQueuePage.tsx` 同时处理审核队列和举报处理两个大功能
- `SettingsPage.tsx` 包含资料/密码/手机/邮箱/屏蔽/静音/注销 7 个功能模块
- `ProfilePage.tsx` 四个 Tab 的渲染逻辑冗长且重复
- `Header.tsx` 集中了搜索、导航、用户菜单、通知等逻辑

**Why it matters**:
- 文件过大导致代码审查困难
- 多人协作时冲突概率增加
- 单个组件职责过多，违反单一职责原则

**Suggested approach** (do NOT implement):
- `ReviewQueuePage.tsx` → 拆分为 `ReviewQueueTab.tsx` 和 `ReportsTab.tsx`
- `SettingsPage.tsx` → 按功能拆分为 `ProfileSection.tsx`、`SecuritySection.tsx`、`BlockListSection.tsx` 等
- `ProfilePage.tsx` → 提取 `ProfileTabContent` 组件，统一四个 Tab 的渲染逻辑
- `Header.tsx` → 提取 `SearchBar.tsx`、`UserMenu.tsx`、`NotificationBell.tsx` 子组件
