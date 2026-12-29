# 主动智能体（Active Agent）— 设计文档

> 汇知网 AI 路线图方向2：为 AI 问答系统增加用户行为分析、个性化内容推荐、学习提醒能力

**状态：** 设计完成，待评审
**日期：** 2026-06-15
**前置依赖：** 方向1（知识库深度增强）已完成 — `user_memories` 表、`knowledge_edges` 表

---

## 1. 概述

### 1.1 目标

将汇知网 AI 从"被动问答"升级为"主动学习管家"：分析用户行为构建画像，基于画像做个性化内容推荐，在合适的时机推送学习提醒。

### 1.2 核心能力

| 能力 | 说明 |
|------|------|
| **用户画像** | 从 `user_memories` + 浏览行为 + 提问历史提取兴趣标签、知识缺口、活跃度 |
| **内容推荐** | 45% 记忆匹配 + 25% 标签重叠 + 20% 知识缺口 + 10% 热度兜底 |
| **学习提醒** | 每日摘要 / 新内容匹配 / 复习提醒 / 连续学习奖励 |
| **模块嵌入** | 各内容模块页顶部横滑推荐条（登录可见，游客隐藏） |
| **学习仪表盘** | `/learning-dashboard` 集中展示画像 + 推荐 + 提醒 |

---

## 2. 架构

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────┐
│                    触发层                             │
│  实时请求         定时任务(6AM)      事件驱动          │
│  GET /api/agent/*   node-cron    contentService hook │
└────────┬────────────────┬──────────────┬────────────┘
         │                │              │
         ▼                ▼              ▼
┌─────────────────────────────────────────────────────┐
│                   服务层                              │
│  analyticsService   recommendationService  reminder  │
│  画像构建/更新        混合推荐策略         提醒生成    │
└────────┬────────────────┬──────────────┬────────────┘
         │                │              │
         ▼                ▼              ▼
┌─────────────────────────────────────────────────────┐
│                   数据层                              │
│  user_profiles  learning_reminders  user_memories    │
│  (画像)         (提醒)              (记忆/向量)       │
│  contents       knowledge_edges     notifications    │
└─────────────────────────────────────────────────────┘
```

### 2.2 三种触发路径

| 路径 | 触发条件 | 延迟 | 用途 |
|------|---------|------|------|
| **实时** | 首页/仪表盘加载时客户端请求 | <100ms | 在线推荐计算 |
| **定时** | node-cron 每日 6:00 AM | 批处理 | 全量每日摘要 + 复习提醒 |
| **事件** | `contentService.createContent` 发布后 | <5s | 新内容匹配→推提醒 |

### 2.3 推荐策略（混合权重）

```
总分 = 0.45 × memoryMatch   // pgvector 余弦相似度匹配 user_memories
     + 0.25 × tagOverlap    // 内容标签 ∩ 用户兴趣标签
     + 0.20 × gapFill       // 内容是否填补用户知识缺口
     + 0.10 × hotness       // 热度兜底（归一化）
```

### 2.4 提醒类型

| type | 触发 | 说明 |
|------|------|------|
| `daily_digest` | 每日 6AM 批处理 | 「今日值得关注的内容」摘要 |
| `new_content` | 内容发布事件 | 「你可能感兴趣的新内容」 |
| `review_nudge` | 每日 6AM 检查 | 「3天未复习，是否继续？」 |
| `streak` | 每日首次活动 | 「已连续学习 N 天」 |

---

## 3. 数据模型

### 3.1 user_profiles

```sql
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interest_tags TEXT[] DEFAULT '{}',          -- 从 user_memories 聚合
  knowledge_gaps TEXT[] DEFAULT '{}',         -- 从问答中提取的薄弱点
  preferred_subjects TEXT[] DEFAULT '{}',     -- 偏好的学段+学科
  activity_level REAL DEFAULT 0,             -- 0~1 活跃度评分
  total_questions INT DEFAULT 0,              -- 累计提问次数
  total_conversations INT DEFAULT 0,          -- 累计对话次数
  last_active_at TIMESTAMPTZ,
  streak_days INT DEFAULT 0,                 -- 连续活跃天数
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);
```

### 3.2 learning_reminders

```sql
CREATE TABLE IF NOT EXISTS learning_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(32) NOT NULL CHECK (type IN ('daily_digest','new_content','review_nudge','streak')),
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  related_content_ids UUID[] DEFAULT '{}',
  is_read BOOLEAN DEFAULT FALSE,
  is_dismissed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reminders_user_unread 
  ON learning_reminders(user_id, created_at DESC) 
  WHERE is_read = FALSE AND is_dismissed = FALSE;
```

---

## 4. 核心服务

### 4.1 analyticsService — 用户画像

```ts
// server/src/services/agent/analyticsService.ts

// 全量重建用户画像（定时任务 / 手动刷新调用）
async function buildUserProfile(userId: string): Promise<UserProfile>

// 轻量更新：每次用户活动后调用（fire-and-forget）
async function updateProfileOnActivity(
  userId: string, 
  activityType: 'question' | 'conversation' | 'browse' | 'feedback'
): Promise<void>

// 内部：从 user_memories 聚合兴趣标签
async function extractInterestTags(userId: string): Promise<string[]>

// 内部：从对话历史分析知识缺口
async function extractKnowledgeGaps(userId: string): Promise<string[]>

// 内部：计算活跃度（最近7天活动次数 × 衰减系数）
async function calcActivityLevel(userId: string): Promise<number>
```

**画像构建流程：**
1. 查询 `user_memories` WHERE user_id，按 importance 排序取 top 20 → 提取标签
2. 查询 `ai_messages` WHERE role='user'，最近 50 条 → LLM 提取知识缺口
3. 查询最近 7 天活动记录 → 计算活跃度
4. 计算 streak_days（连续有活动的天数）
5. UPSERT INTO `user_profiles`

### 4.2 recommendationService — 内容推荐

```ts
// server/src/services/agent/recommendationService.ts

// 为用户生成推荐列表（实时 API 调用）
async function getRecommendations(
  userId: string, 
  limit?: number,     // 默认 10
  module?: string     // 可选：限定内容模块
): Promise<Recommendation[]>

// 新内容发布后匹配感兴趣的用户（事件驱动）
async function matchNewContent(
  contentId: string
): Promise<Array<{ userId: string; reason: string; score: number }>>

// 内部：计算内容与用户画像的匹配分
function calcMatchScore(
  content: ContentRow, 
  profile: UserProfile, 
  relevantMemories: UserMemory[]
): number
```

**推荐请求流程（<100ms）：**
1. 取用户画像（`user_profiles` 缓存）
2. 取用户 top 5 重要记忆的 embedding → avg → 查询向量
3. pgvector 搜索 `knowledge_chunks` WHERE embedding <=> query_vector，取 top 50
4. 去重得到 content_id 列表 → 取 content 详情
5. 计算混合得分（45% memory + 25% tag + 20% gap + 10% hotness）
6. 排序返回 top N，附推荐理由

### 4.3 reminderService — 学习提醒

```ts
// server/src/services/agent/reminderService.ts

// 每日摘要生成（6AM 定时任务）
async function generateDailyDigest(userId: string): Promise<void>

// 新内容匹配提醒（事件驱动）
async function createContentMatchReminder(
  userId: string, 
  contentId: string, 
  reason: string
): Promise<void>

// 复习提醒检查（6AM 定时任务）
async function checkReviewNudge(userId: string): Promise<void>
```

**每日摘要生成逻辑：**
1. 为活跃用户（最近3天有活动）调用 getRecommendations(userId, 5)
2. 生成 `daily_digest` 类型提醒
3. 插入 `learning_reminders`

**复习提醒逻辑：**
1. 查询用户最近一次 AI 对话时间
2. 若距今天数 ≥ 3，且用户记忆中有未复习内容
3. 生成 `review_nudge` 提醒

---

## 5. API 设计

### 5.1 端点

所有端点挂载在 `/api/agent`，除 `GET` 外均需登录。

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/agent/recommendations?limit=10&module=knowledge` | 获取个性化推荐 |
| `GET` | `/api/agent/profile` | 获取当前用户画像 |
| `POST` | `/api/agent/profile/refresh` | 手动触发画像重建 |
| `GET` | `/api/agent/reminders?limit=20` | 获取提醒列表 |
| `POST` | `/api/agent/reminders/:id/read` | 标记提醒已读 |
| `POST` | `/api/agent/reminders/:id/dismiss` | 关闭提醒 |

### 5.2 GET /api/agent/recommendations 响应

```json
{
  "items": [
    {
      "id": "uuid",
      "title": "深度学习入门指南",
      "type": "knowledge",
      "reason": "基于你的学习记录",
      "reasonType": "memory",
      "score": 0.87,
      "summary": "...",
      "tags": ["AI", "深度学习"],
      "createdAt": "2026-06-15T00:00:00Z"
    }
  ]
}
```

### 5.3 GET /api/agent/profile 响应

```json
{
  "interestTags": ["AI", "数学", "编程"],
  "knowledgeGaps": ["线性代数", "概率论"],
  "preferredSubjects": ["university:计算机科学"],
  "activityLevel": 0.72,
  "totalQuestions": 15,
  "totalConversations": 8,
  "streakDays": 5,
  "lastActiveAt": "2026-06-15T10:30:00Z"
}
```

### 5.4 contentService 钩子

在 `server/src/services/contentService.ts` 的 `createContent` 中，当 `status === 'published'` 时追加：

```ts
// Fire-and-forget: 匹配感兴趣用户并推送提醒
import('./agent/recommendationService.js').then(({ matchNewContent }) => {
  matchNewContent(row.id).then(matches => {
    matches.slice(0, 50).forEach(m => {
      import('./agent/reminderService.js').then(({ createContentMatchReminder }) => {
        createContentMatchReminder(m.userId, row.id, m.reason).catch(() => {})
      })
    })
  }).catch(() => {})
}).catch(() => {})
```

---

## 6. 前端设计

### 6.1 新增页面：学习仪表盘 `/learning-dashboard`

三栏布局：

```
┌──────────────────────────────────────────────────────────┐
│  📊 学习仪表盘                                            │
├──────────────┬────────────────────┬──────────────────────┤
│  用户画像     │  为你推荐           │  学习提醒             │
│  ┌──────────┐│  ┌────────────────┐│  ┌──────────────────┐│
│  │ 兴趣标签  ││  │ 推荐文章卡片    ││  │ 🕐 今日摘要       ││
│  │ AI 数学   ││  │ 推荐理由: 记忆  ││  │ 📌 新内容匹配     ││
│  │ 编程      ││  └────────────────┘│  │ 📖 复习提醒       ││
│  │          ││  ┌────────────────┐│  │ 🔥 连续5天!      ││
│  │ 活跃度    ││  │ 推荐文章卡片    ││  └──────────────────┘│
│  │ ██████░░ ││  │ 推荐理由: 标签  ││                      │
│  │          ││  └────────────────┘│                      │
│  │ 连续5天   ││                    │                      │
│  └──────────┘│                    │                      │
└──────────────┴────────────────────┴──────────────────────┘
```

### 6.2 模块内嵌推荐条

登录用户在各模块列表页顶部看到横滑推荐卡片（最多5张），游客不显示。

```
┌─────────────────────────────────────────────────┐
│  📚 为你推荐（知无涯）                   → 横滑   │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐           │
│  │ 文章1    │ │ 文章2    │ │ 文章3    │           │
│  │ 基于记忆 │ │ 填补缺口 │ │ 标签匹配 │           │
│  └─────────┘ └─────────┘ └─────────┘           │
├─────────────────────────────────────────────────┤
│  [正常列表内容...]                                │
└─────────────────────────────────────────────────┘
```

### 6.3 AI 悬浮按钮增强

在 `AIFloatingButton` 上叠加新功能：

- **红点徽章**：显示未读提醒数量
- **菜单项**：「📊 学习报告」→ 导航到 `/learning-dashboard`
- 状态来自 `agentStore.unreadCount`

### 6.4 组件清单

| 组件 | 用途 |
|------|------|
| `ModuleRecommendBar` | 各模块页顶部横滑推荐条（props: `module`） |
| `UserProfileCard` | 学习仪表盘：标签云 + 活跃度条 + 连续天数 |
| `RecommendationList` | 推荐卡片列表，带推荐理由标签 |
| `LearningReminderList` | 提醒时间线，支持标记已读/关闭 |
| `AgentEntryBadge` | AI 悬浮按钮上红点计数 |

### 6.5 Store：agentStore

```ts
interface AgentState {
  // 推荐
  recommendations: Recommendation[]
  recommendationsLoading: boolean

  // 画像
  profile: UserProfile | null
  profileLoading: boolean

  // 提醒
  reminders: LearningReminder[]
  remindersLoading: boolean
  unreadCount: number

  // Actions
  fetchRecommendations: (module?: string) => Promise<void>
  fetchProfile: () => Promise<void>
  fetchReminders: () => Promise<void>
  markReminderRead: (id: string) => Promise<void>
  dismissReminder: (id: string) => Promise<void>
  refreshProfile: () => Promise<void>
}
```

---

## 7. 定时任务

在 `server/src/app.ts` 中注册：

```ts
import cron from 'node-cron'

// 每日 6:00 AM — 全量用户摘要 + 复习提醒
cron.schedule('0 6 * * *', async () => {
  const { pool } = await import('./db/pool.js')
  const { rows } = await pool.query(
    `SELECT user_id FROM user_profiles 
     WHERE last_active_at > NOW() - INTERVAL '3 days'`
  )
  for (const { user_id } of rows) {
    try {
      const { generateDailyDigest, checkReviewNudge } = 
        await import('./services/agent/reminderService.js')
      await generateDailyDigest(user_id)
      await checkReviewNudge(user_id)
    } catch (err) {
      console.error(`Daily job failed for user ${user_id}:`, err)
    }
  }
})
```

---

## 8. 文件清单

| # | 文件 | 操作 | 说明 |
|---|------|------|------|
| 1 | `server/sql/028_user_profiles.sql` | 新建 | user_profiles 表 |
| 2 | `server/sql/029_learning_reminders.sql` | 新建 | learning_reminders 表 |
| 3 | `server/src/services/agent/analyticsService.ts` | 新建 | 用户画像服务 |
| 4 | `server/src/services/agent/recommendationService.ts` | 新建 | 推荐服务 |
| 5 | `server/src/services/agent/reminderService.ts` | 新建 | 提醒服务 |
| 6 | `server/src/routes/agent.ts` | 新建 | 6个 API 端点 |
| 7 | `server/src/app.ts` | 修改 | 注册路由 + 定时任务 |
| 8 | `server/src/services/contentService.ts` | 修改 | 发布钩子 |
| 9 | `src/pages/LearningDashboardPage.tsx` | 新建 | 学习仪表盘 |
| 10 | `src/components/agent/ModuleRecommendBar.tsx` | 新建 | 模块推荐横滑条 |
| 11 | `src/components/agent/UserProfileCard.tsx` | 新建 | 用户画像卡片 |
| 12 | `src/components/agent/RecommendationList.tsx` | 新建 | 推荐列表 |
| 13 | `src/components/agent/LearningReminderList.tsx` | 新建 | 提醒时间线 |
| 14 | `src/store/agentStore.ts` | 新建 | Zustand store |
| 15 | `src/App.tsx` | 修改 | 添加路由 |
| 16 | `src/components/ai/AIFloatingButton.tsx` | 修改 | 红点 + 菜单项 |
| 17 | `src/pages/KnowledgePage.tsx` | 修改 | 插入推荐条 |
| 18 | `src/pages/CommunityPage.tsx` | 修改 | 插入推荐条 |
| 19 | `src/pages/CollaborationPage.tsx` | 修改 | 插入推荐条 |
| 20 | `src/pages/NewsPage.tsx` | 修改 | 插入推荐条 |
| 21 | `server/src/services/agent/__tests__/analyticsService.test.ts` | 新建 | 画像测试 |
| 22 | `server/src/services/agent/__tests__/recommendationService.test.ts` | 新建 | 推荐测试 |

**合计：22 个文件（14 新建、8 修改）**

---

## 9. 测试策略

### 9.1 单元测试

`analyticsService.test.ts`：
- `buildUserProfile` 为新用户生成默认画像
- `updateProfileOnActivity` 正确更新活跃度和统计计数
- `extractInterestTags` 从记忆中正确提取标签
- `calcActivityLevel` 衰减计算正确
- streak_days 计算正确（含中断重置）

`recommendationService.test.ts`：
- `getRecommendations` 无画像用户返回热度兜底
- 记忆匹配权重生效（修改 user_memories 后推荐变化）
- `matchNewContent` 正确找到匹配用户
- 模块过滤生效（module 参数）

### 9.2 集成测试

- 发布新内容 → `matchNewContent` 被调用 → `learning_reminders` 有新记录
- `GET /api/agent/recommendations` 返回正确结构和推荐理由
- `POST /api/agent/profile/refresh` 触发画像重建

### 9.3 E2E 测试（Playwright）

- 登录用户访问知无涯页面 → 看到推荐横滑条
- 登录用户访问 `/learning-dashboard` → 三栏渲染正常
- 游客访问模块页 → 不显示推荐条
- AI 悬浮按钮显示未读计数（有提醒时）

---

## 10. 注意事项

1. **游客处理**：所有推荐/提醒功能仅对登录用户可用。未登录时 API 返回空数组，前端隐藏推荐条。
2. **冷启动**：新用户无画像时，推荐完全走热度兜底（10% 权重变 100%）。
3. **性能**：推荐实时计算控制在 100ms 内（通过索引和 LIMIT 保证）。
4. **幂等**：定时任务可能重复执行，提醒生成需去重（同一 user+type+content 24h 内不重复）。
5. **动态导入**：contentService 钩子使用 `import()` 避免循环依赖。
6. **错误隔离**：所有 fire-and-forget 调用必须有 `.catch(() => {})` 防止未处理拒绝。
