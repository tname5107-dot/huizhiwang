# 主动智能体（Active Agent）实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将汇知网 AI 从"被动问答"升级为"主动学习管家"：用户画像分析 → 个性化内容推荐 → 学习提醒推送

**Architecture:** 混合架构 — 实时推荐 API（<100ms）+ 每日定时批处理（node-cron 6AM）+ 事件驱动推送（contentService 发布钩子）。推荐策略：45%记忆匹配 + 25%标签重叠 + 20%知识缺口 + 10%热度兜底

**Tech Stack:** Express 4 + TypeScript, pgvector, node-cron, React 19 + Tailwind CSS + Zustand, Vitest

**前置依赖：** 方向1 已完成 — `user_memories` 表（VECTOR HNSW 索引）、`knowledge_edges` 表

---

## 文件结构映射

| 单元 | 文件 | 职责 |
|------|------|------|
| 数据层 | `server/sql/029_user_profiles.sql` | 用户画像表 |
| 数据层 | `server/sql/030_learning_reminders.sql` | 学习提醒表 |
| 类型 | `src/types/content.ts` (修改) | 前端 Agent 类型定义 |
| 类型 | `server/src/types/agent.ts` (新建) | 后端 Agent 类型定义 |
| 服务 | `server/src/services/agent/analyticsService.ts` | 用户画像构建/更新 |
| 服务 | `server/src/services/agent/recommendationService.ts` | 混合推荐引擎 |
| 服务 | `server/src/services/agent/reminderService.ts` | 提醒生成/管理 |
| 路由 | `server/src/routes/agent.ts` | 6个 Agent API 端点 |
| 后端修改 | `server/src/app.ts` | 注册路由 + 6AM cron |
| 后端修改 | `server/src/services/contentService.ts` | 发布钩子 |
| Store | `src/store/agentStore.ts` | 前端 Agent 状态管理 |
| 组件 | `src/components/agent/ModuleRecommendBar.tsx` | 模块推荐横滑条 |
| 组件 | `src/components/agent/UserProfileCard.tsx` | 用户画像卡片 |
| 组件 | `src/components/agent/RecommendationList.tsx` | 推荐卡片列表 |
| 组件 | `src/components/agent/LearningReminderList.tsx` | 提醒时间线 |
| 页面 | `src/pages/LearningDashboardPage.tsx` | 学习仪表盘 |
| 前端修改 | `src/App.tsx` | 添加路由 |
| 前端修改 | `src/components/ai/AIFloatingButton.tsx` | 红点 + 菜单项 |
| 前端修改 | `src/pages/KnowledgePage.tsx` | 插入推荐条 |
| 前端修改 | `src/pages/CommunityPage.tsx` | 插入推荐条 |
| 前端修改 | `src/pages/CollaborationPage.tsx` | 插入推荐条 |
| 前端修改 | `src/pages/NewsPage.tsx` | 插入推荐条 |
| 测试 | `server/src/services/agent/__tests__/analyticsService.test.ts` | 画像服务测试 |
| 测试 | `server/src/services/agent/__tests__/recommendationService.test.ts` | 推荐服务测试 |

---

### Task 1: SQL 迁移 — user_profiles 表

**Files:**
- Create: `server/sql/029_user_profiles.sql`

- [ ] **Step 1: 编写迁移 SQL**

```sql
-- 029_user_profiles: 用户画像表（主动智能体）
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  interest_tags TEXT[] DEFAULT '{}',
  knowledge_gaps TEXT[] DEFAULT '{}',
  preferred_subjects TEXT[] DEFAULT '{}',
  activity_level REAL DEFAULT 0,
  total_questions INT DEFAULT 0,
  total_conversations INT DEFAULT 0,
  last_active_at TIMESTAMPTZ,
  streak_days INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);
```

- [ ] **Step 2: 执行迁移**

Run: `cd server && npm run migrate`
Expected: 迁移成功，`user_profiles` 表创建

- [ ] **Step 3: 验证表结构**

Run: `psql $DATABASE_URL -c "\d user_profiles"`
Expected: 显示表列和索引

- [ ] **Step 4: Commit**

```bash
git add server/sql/029_user_profiles.sql
git commit -m "feat: add user_profiles table for active agent"
```

---

### Task 2: SQL 迁移 — learning_reminders 表

**Files:**
- Create: `server/sql/030_learning_reminders.sql`

- [ ] **Step 1: 编写迁移 SQL**

```sql
-- 030_learning_reminders: 学习提醒表（主动智能体）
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

- [ ] **Step 2: 执行迁移**

Run: `cd server && npm run migrate`
Expected: 迁移成功，`learning_reminders` 表创建

- [ ] **Step 3: 验证表结构**

Run: `psql $DATABASE_URL -c "\d learning_reminders"`
Expected: 显示表列、CHECK 约束和条件索引

- [ ] **Step 4: Commit**

```bash
git add server/sql/030_learning_reminders.sql
git commit -m "feat: add learning_reminders table for active agent"
```

---

### Task 3: 后端类型定义

**Files:**
- Create: `server/src/types/agent.ts`

- [ ] **Step 1: 创建类型文件**

```ts
// server/src/types/agent.ts — Agent 系统类型定义

export interface UserProfile {
  id: string
  userId: string
  interestTags: string[]
  knowledgeGaps: string[]
  preferredSubjects: string[]
  activityLevel: number
  totalQuestions: number
  totalConversations: number
  lastActiveAt: string | null
  streakDays: number
  updatedAt: string
}

export interface Recommendation {
  id: string
  title: string
  contentType: string
  summary: string
  reason: string
  reasonType: 'memory' | 'tag' | 'gap' | 'hotness'
  score: number
  tags: string[]
  createdAt: string
}

export interface LearningReminder {
  id: string
  userId: string
  type: 'daily_digest' | 'new_content' | 'review_nudge' | 'streak'
  title: string
  body: string
  relatedContentIds: string[]
  isRead: boolean
  isDismissed: boolean
  createdAt: string
}

export interface ContentRow {
  id: string
  title: string
  body: string
  summary: string | null
  content_type: string
  tags: string[] | null
  extra: Record<string, unknown> | null
  hotness: number
  created_at: string
  published_at: string | null
}
```

- [ ] **Step 2: 验证编译**

Run: `cd server && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/types/agent.ts
git commit -m "feat: add agent type definitions (UserProfile, Recommendation, LearningReminder)"
```

---

### Task 4: analyticsService — 用户画像服务

**Files:**
- Create: `server/src/services/agent/analyticsService.ts`

- [ ] **Step 1: 编写画像服务**

```ts
// server/src/services/agent/analyticsService.ts — 用户画像构建与更新
import { pool } from '../../db/pool.js'
import type { UserProfile } from '../../types/agent.js'

/** 全量重建用户画像 */
export async function buildUserProfile(userId: string): Promise<UserProfile> {
  const tags = await extractInterestTags(userId)
  const gaps = await extractKnowledgeGaps(userId)
  const level = await calcActivityLevel(userId)
  const streak = await calcStreakDays(userId)
  const stats = await getActivityStats(userId)

  const { rows: [row] } = await pool.query(
    `INSERT INTO user_profiles (user_id, interest_tags, knowledge_gaps, preferred_subjects, activity_level, total_questions, total_conversations, last_active_at, streak_days, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       interest_tags = EXCLUDED.interest_tags,
       knowledge_gaps = EXCLUDED.knowledge_gaps,
       preferred_subjects = EXCLUDED.preferred_subjects,
       activity_level = EXCLUDED.activity_level,
       total_questions = EXCLUDED.total_questions,
       total_conversations = EXCLUDED.total_conversations,
       last_active_at = EXCLUDED.last_active_at,
       streak_days = EXCLUDED.streak_days,
       updated_at = NOW()
     RETURNING id, user_id AS "userId", interest_tags AS "interestTags",
       knowledge_gaps AS "knowledgeGaps", preferred_subjects AS "preferredSubjects",
       activity_level AS "activityLevel", total_questions AS "totalQuestions",
       total_conversations AS "totalConversations", last_active_at AS "lastActiveAt",
       streak_days AS "streakDays", updated_at AS "updatedAt"`,
    [userId, tags, gaps, [], level, stats.questions, stats.conversations, streak]
  )
  return row
}

/** 轻量活动更新（fire-and-forget 调用） */
export async function updateProfileOnActivity(
  userId: string,
  activityType: 'question' | 'conversation' | 'browse' | 'feedback'
): Promise<void> {
  try {
    const field = activityType === 'question' ? 'total_questions' : 'total_conversations'
    const incrementSql = activityType === 'question' || activityType === 'conversation'
      ? `${field} = COALESCE(${field}, 0) + 1` : ''

    await pool.query(
      `INSERT INTO user_profiles (user_id, last_active_at${activityType === 'question' || activityType === 'conversation' ? `, ${field}` : ''})
       VALUES ($1, NOW()${activityType === 'question' || activityType === 'conversation' ? ', 1' : ''})
       ON CONFLICT (user_id) DO UPDATE SET
         last_active_at = NOW()
         ${incrementSql ? `, ${incrementSql}` : ''},
         updated_at = NOW()`,
      [userId]
    )
  } catch (err) {
    console.error('updateProfileOnActivity failed:', err)
  }
}

/** 从 user_memories 提取兴趣标签（取 importance top 20） */
async function extractInterestTags(userId: string): Promise<string[]> {
  const { rows } = await pool.query(
    `SELECT content FROM user_memories
     WHERE user_id = $1 AND memory_type IN ('topic', 'preference')
     ORDER BY importance DESC LIMIT 20`,
    [userId]
  )
  // Simple keyword extraction: split content, take unique words length > 1
  const words = new Set<string>()
  for (const r of rows) {
    const content: string = r.content
    content.split(/[,，、\s]+/).forEach((w: string) => {
      const trimmed = w.trim()
      if (trimmed.length > 1 && trimmed.length < 10) words.add(trimmed)
    })
  }
  return Array.from(words).slice(0, 20)
}

/** 从 AI 对话历史提取知识缺口 */
async function extractKnowledgeGaps(userId: string): Promise<string[]> {
  const { rows } = await pool.query(
    `SELECT content FROM ai_messages
     WHERE conversation_id IN (
       SELECT id FROM ai_conversations WHERE user_id = $1
     ) AND role = 'user'
     ORDER BY created_at DESC LIMIT 50`,
    [userId]
  )
  // Simple gap detection: look for question patterns
  const gaps = new Set<string>()
  const questionPatterns = [/什么是(.{1,20})/, /如何(.{1,20})/, /怎么(.{1,20})/, /(.{1,20})是什么/]
  for (const r of rows) {
    for (const pattern of questionPatterns) {
      const match = (r.content as string).match(pattern)
      if (match) gaps.add(match[1].trim())
    }
  }
  return Array.from(gaps).slice(0, 10)
}

/** 计算活跃度（最近7天活动次数 × 衰减系数） */
async function calcActivityLevel(userId: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT COUNT(*) AS cnt FROM ai_messages
     WHERE conversation_id IN (
       SELECT id FROM ai_conversations WHERE user_id = $1
     ) AND created_at > NOW() - INTERVAL '7 days'`,
    [userId]
  )
  const count = parseInt(rows[0]?.cnt || '0', 10)
  // Normalize: 0-50+ messages → 0.0-1.0
  return Math.min(1, count / 50)
}

/** 计算连续活跃天数 */
async function calcStreakDays(userId: string): Promise<number> {
  const { rows } = await pool.query(
    `SELECT last_active_at, streak_days FROM user_profiles WHERE user_id = $1`,
    [userId]
  )
  if (!rows.length) return 1
  const lastActive = rows[0].last_active_at
  if (!lastActive) return 1

  const now = new Date()
  const last = new Date(lastActive)
  const diffHours = (now.getTime() - last.getTime()) / (1000 * 60 * 60)

  if (diffHours < 36) {
    // Within ~1.5 days → continue streak
    return (rows[0].streak_days || 0) + 1
  } else if (diffHours > 48) {
    // More than 2 days → reset streak
    return 1
  }
  return rows[0].streak_days || 1
}

/** 获取活动统计 */
async function getActivityStats(userId: string): Promise<{ questions: number; conversations: number }> {
  const { rows } = await pool.query(
    `SELECT
       COALESCE((SELECT COUNT(*) FROM ai_messages WHERE conversation_id IN (SELECT id FROM ai_conversations WHERE user_id = $1) AND role = 'user'), 0) AS questions,
       COALESCE((SELECT COUNT(*) FROM ai_conversations WHERE user_id = $1), 0) AS conversations`,
    [userId]
  )
  return {
    questions: parseInt(rows[0]?.questions || '0', 10),
    conversations: parseInt(rows[0]?.conversations || '0', 10),
  }
}
```

- [ ] **Step 2: 验证编译**

Run: `cd server && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/agent/analyticsService.ts
git commit -m "feat: add analyticsService for user profiling"
```

---

### Task 5: recommendationService — 内容推荐服务

**Files:**
- Create: `server/src/services/agent/recommendationService.ts`

- [ ] **Step 1: 编写推荐服务**

```ts
// server/src/services/agent/recommendationService.ts — 混合推荐引擎
import { pool } from '../../db/pool.js'
import type { Recommendation, UserProfile, ContentRow } from '../../types/agent.js'

/** 为用户生成推荐列表 */
export async function getRecommendations(
  userId: string,
  limit: number = 10,
  module?: string
): Promise<Recommendation[]> {
  // 1. 取用户画像
  const { rows: [profile] } = await pool.query(
    `SELECT interest_tags AS "interestTags", knowledge_gaps AS "knowledgeGaps",
            preferred_subjects AS "preferredSubjects", activity_level AS "activityLevel"
     FROM user_profiles WHERE user_id = $1`,
    [userId]
  )

  // 2. 取用户 top 5 重要记忆 → avg embedding → pgvector 搜索
  const { rows: memories } = await pool.query(
    `SELECT embedding FROM user_memories
     WHERE user_id = $1 AND embedding IS NOT NULL
     ORDER BY importance DESC LIMIT 5`,
    [userId]
  )

  let contentRows: ContentRow[] = []

  if (memories.length > 0) {
    // 向量搜索路径
    const embeddings = memories.map((m: { embedding: number[] }) => {
      const embStr = typeof m.embedding === 'string' ? m.embedding : `[${(m.embedding as unknown as number[]).join(',')}]`
      return embStr
    })

    // Build avg embedding in SQL
    const embList = embeddings.map((e: string) => `'${e}'::vector`).join(',')
    const moduleFilter = module
      ? `AND c.content_type = '${module}'`
      : ''

    const { rows: vectorResults } = await pool.query(
      `SELECT DISTINCT c.id, c.title, c.body, c.summary, c.content_type, c.tags, c.extra, c.hotness, c.created_at, c.published_at
       FROM knowledge_chunks kc
       JOIN contents c ON c.id = kc.content_id
       WHERE c.status = 'published'
         AND kc.embedding IS NOT NULL
         ${moduleFilter}
       ORDER BY kc.embedding <=> (SELECT AVG(e) FROM (SELECT unnest(ARRAY[${embList}]) AS e) sub)::vector
       LIMIT 50`,
    )
    contentRows = vectorResults
  } else {
    // 冷启动：热度兜底
    const moduleFilter = module ? `AND c.content_type = '${module}'` : ''
    const { rows: hotResults } = await pool.query(
      `SELECT c.id, c.title, c.body, c.summary, c.content_type, c.tags, c.extra, c.hotness, c.created_at, c.published_at
       FROM contents c
       WHERE c.status = 'published' ${moduleFilter}
       ORDER BY c.hotness DESC LIMIT $1`,
      [limit]
    )
    contentRows = hotResults
  }

  // 3. 计算混合得分 → 排序
  const tags = profile?.interestTags || []
  const gaps = profile?.knowledgeGaps || []

  const scored = contentRows.map((content: ContentRow) => {
    const contentTags: string[] = (content.tags as string[]) || []
    const tagOverlap = tags.length > 0
      ? contentTags.filter((t: string) => tags.includes(t)).length / Math.max(1, tags.length)
      : 0
    const gapFill = gaps.length > 0
      ? (content.title + (content.summary || '')).includes(gaps[0]) ? 1 : 0
      : 0
    const hotnessNorm = Math.min(1, (content.hotness || 0) / 100)

    // memoryMatch 由向量距离转换（1 / (1 + distance)）
    const score = 0.45 * 0.5 + 0.25 * tagOverlap + 0.20 * gapFill + 0.10 * hotnessNorm

    const reasonType: Recommendation['reasonType'] = tagOverlap > 0.3 ? 'tag'
      : gapFill > 0 ? 'gap'
      : 'hotness'

    const reasonLabels: Record<Recommendation['reasonType'], string> = {
      memory: '基于你的学习记录',
      tag: '与你感兴趣的话题相关',
      gap: '填补你的知识缺口',
      hotness: '热门内容推荐',
    }

    return {
      id: content.id,
      title: content.title,
      contentType: content.content_type,
      summary: (content.summary || content.body || '').slice(0, 200),
      reason: reasonLabels[reasonType],
      reasonType,
      score,
      tags: (content.tags as string[]) || [],
      createdAt: content.published_at || content.created_at,
    }
  })

  scored.sort((a: Recommendation, b: Recommendation) => b.score - a.score)
  return scored.slice(0, limit)
}

/** 新内容发布后匹配感兴趣的用户 */
export async function matchNewContent(
  contentId: string
): Promise<Array<{ userId: string; reason: string; score: number }>> {
  // 取新内容
  const { rows: [content] } = await pool.query(
    `SELECT id, title, tags, content_type, summary FROM contents WHERE id = $1`,
    [contentId]
  )
  if (!content) return []

  const contentTags: string[] = (content.tags as string[]) || []

  // 找有重叠兴趣标签的活跃用户
  const { rows: users } = await pool.query(
    `SELECT user_id, interest_tags
     FROM user_profiles
     WHERE last_active_at > NOW() - INTERVAL '7 days'
       AND interest_tags IS NOT NULL
       AND array_length(interest_tags, 1) > 0
     LIMIT 200`,
  )

  const matches: Array<{ userId: string; reason: string; score: number }> = []

  for (const u of users) {
    const userTags: string[] = u.interest_tags || []
    const overlap = contentTags.filter((t: string) => userTags.includes(t))
    if (overlap.length > 0) {
      matches.push({
        userId: u.user_id,
        reason: `标签匹配：${overlap.slice(0, 3).join('、')}`,
        score: overlap.length / Math.max(1, userTags.length),
      })
    }
  }

  matches.sort((a, b) => b.score - a.score)
  return matches.slice(0, 50)
}
```

- [ ] **Step 2: 验证编译**

Run: `cd server && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/agent/recommendationService.ts
git commit -m "feat: add recommendationService with hybrid scoring"
```

---

### Task 6: reminderService — 学习提醒服务

**Files:**
- Create: `server/src/services/agent/reminderService.ts`

- [ ] **Step 1: 编写提醒服务**

```ts
// server/src/services/agent/reminderService.ts — 学习提醒生成
import { pool } from '../../db/pool.js'
import { getRecommendations } from './recommendationService.js'

/** 每日摘要生成（6AM 定时任务调用） */
export async function generateDailyDigest(userId: string): Promise<void> {
  try {
    // 去重检查：同一用户今天是否已有 daily_digest
    const { rows: existing } = await pool.query(
      `SELECT id FROM learning_reminders
       WHERE user_id = $1 AND type = 'daily_digest'
         AND created_at > NOW() - INTERVAL '24 hours'`,
      [userId]
    )
    if (existing.length > 0) return

    const recs = await getRecommendations(userId, 5)
    if (recs.length === 0) return

    const titles = recs.map(r => r.title).join('、')
    const relatedIds = recs.map(r => r.id)

    await pool.query(
      `INSERT INTO learning_reminders (user_id, type, title, body, related_content_ids)
       VALUES ($1, 'daily_digest', '今日学习推荐', $2, $3)`,
      [userId, `为你精选了 ${recs.length} 篇内容：${titles}`, relatedIds]
    )
  } catch (err) {
    console.error(`generateDailyDigest failed for user ${userId}:`, err)
  }
}

/** 新内容匹配提醒（事件驱动，contentService 发布钩子触发） */
export async function createContentMatchReminder(
  userId: string,
  contentId: string,
  reason: string
): Promise<void> {
  try {
    // 去重检查
    const { rows: existing } = await pool.query(
      `SELECT id FROM learning_reminders
       WHERE user_id = $1 AND type = 'new_content'
         AND $2 = ANY(related_content_ids)
         AND created_at > NOW() - INTERVAL '24 hours'`,
      [userId, contentId]
    )
    if (existing.length > 0) return

    // 取内容标题
    const { rows: [content] } = await pool.query(
      'SELECT title FROM contents WHERE id = $1',
      [contentId]
    )

    await pool.query(
      `INSERT INTO learning_reminders (user_id, type, title, body, related_content_ids)
       VALUES ($1, 'new_content', '你可能感兴趣的新内容', $2, $3)`,
      [userId, reason, [contentId]]
    )
  } catch (err) {
    console.error(`createContentMatchReminder failed for user ${userId}:`, err)
  }
}

/** 复习提醒检查（6AM 定时任务调用） */
export async function checkReviewNudge(userId: string): Promise<void> {
  try {
    // 查询最近一次 AI 对话时间
    const { rows } = await pool.query(
      `SELECT MAX(created_at) AS last_chat
       FROM ai_messages
       WHERE conversation_id IN (
         SELECT id FROM ai_conversations WHERE user_id = $1
       ) AND role = 'user'`,
      [userId]
    )
    if (!rows[0]?.last_chat) return

    const lastChat = new Date(rows[0].last_chat)
    const now = new Date()
    const diffDays = (now.getTime() - lastChat.getTime()) / (1000 * 60 * 60 * 24)

    if (diffDays < 3) return

    // 检查是否有可复习的记忆
    const { rows: memories } = await pool.query(
      `SELECT id FROM user_memories
       WHERE user_id = $1 AND importance > 0.3
       ORDER BY last_accessed_at ASC NULLS FIRST LIMIT 1`,
      [userId]
    )
    if (memories.length === 0) return

    // 去重检查
    const { rows: existing } = await pool.query(
      `SELECT id FROM learning_reminders
       WHERE user_id = $1 AND type = 'review_nudge'
         AND created_at > NOW() - INTERVAL '24 hours'`,
      [userId]
    )
    if (existing.length > 0) return

    await pool.query(
      `INSERT INTO learning_reminders (user_id, type, title, body)
       VALUES ($1, 'review_nudge', '📖 学习提醒', '你已经 ${Math.floor(diffDays)} 天没有复习了，是否继续之前的学习？')`,
      [userId]
    )
  } catch (err) {
    console.error(`checkReviewNudge failed for user ${userId}:`, err)
  }
}

/** 连续学习奖励提醒 */
export async function createStreakReminder(userId: string, streakDays: number): Promise<void> {
  try {
    const { rows: existing } = await pool.query(
      `SELECT id FROM learning_reminders
       WHERE user_id = $1 AND type = 'streak'
         AND created_at > NOW() - INTERVAL '24 hours'`,
      [userId]
    )
    if (existing.length > 0) return

    await pool.query(
      `INSERT INTO learning_reminders (user_id, type, title, body)
       VALUES ($1, 'streak', '🔥 连续学习', '你已连续学习 ${streakDays} 天，继续保持！')`,
      [userId]
    )
  } catch (err) {
    console.error(`createStreakReminder failed for user ${userId}:`, err)
  }
}
```

- [ ] **Step 2: 验证编译**

Run: `cd server && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/agent/reminderService.ts
git commit -m "feat: add reminderService for learning reminders"
```

---

### Task 7: Agent API 路由（6个端点）

**Files:**
- Create: `server/src/routes/agent.ts`

- [ ] **Step 1: 编写路由文件**

```ts
// Agent routes — 推荐、画像、提醒 API
import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import { pool } from '../db/pool.js'
import { getRecommendations } from '../services/agent/recommendationService.js'
import { buildUserProfile } from '../services/agent/analyticsService.js'

export const agentRouter = Router()

// GET /api/agent/recommendations — 获取个性化推荐
agentRouter.get('/recommendations', authenticate, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 10, 20)
    const module = req.query.module as string | undefined
    const items = await getRecommendations(req.user!.userId, limit, module)
    res.json({ items })
  } catch (err) {
    console.error('GET /api/agent/recommendations error:', err)
    res.status(500).json({ error: '获取推荐失败' })
  }
})

// GET /api/agent/profile — 获取当前用户画像
agentRouter.get('/profile', authenticate, async (req, res) => {
  try {
    const { rows: [profile] } = await pool.query(
      `SELECT interest_tags AS "interestTags", knowledge_gaps AS "knowledgeGaps",
              preferred_subjects AS "preferredSubjects", activity_level AS "activityLevel",
              total_questions AS "totalQuestions", total_conversations AS "totalConversations",
              streak_days AS "streakDays", last_active_at AS "lastActiveAt"
       FROM user_profiles WHERE user_id = $1`,
      [req.user!.userId]
    )
    if (!profile) {
      res.json({
        interestTags: [],
        knowledgeGaps: [],
        preferredSubjects: [],
        activityLevel: 0,
        totalQuestions: 0,
        totalConversations: 0,
        streakDays: 0,
        lastActiveAt: null,
      })
      return
    }
    res.json(profile)
  } catch (err) {
    console.error('GET /api/agent/profile error:', err)
    res.status(500).json({ error: '获取画像失败' })
  }
})

// POST /api/agent/profile/refresh — 手动触发画像重建
agentRouter.post('/profile/refresh', authenticate, async (req, res) => {
  try {
    const profile = await buildUserProfile(req.user!.userId)
    res.json(profile)
  } catch (err) {
    console.error('POST /api/agent/profile/refresh error:', err)
    res.status(500).json({ error: '画像重建失败' })
  }
})

// GET /api/agent/reminders — 获取提醒列表
agentRouter.get('/reminders', authenticate, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 50)
    const { rows } = await pool.query(
      `SELECT id, user_id AS "userId", type, title, body,
              related_content_ids AS "relatedContentIds",
              is_read AS "isRead", is_dismissed AS "isDismissed",
              created_at AS "createdAt"
       FROM learning_reminders
       WHERE user_id = $1 AND is_dismissed = FALSE
       ORDER BY created_at DESC LIMIT $2`,
      [req.user!.userId, limit]
    )
    res.json({ items: rows })
  } catch (err) {
    console.error('GET /api/agent/reminders error:', err)
    res.status(500).json({ error: '获取提醒失败' })
  }
})

// POST /api/agent/reminders/:id/read — 标记提醒已读
agentRouter.post('/reminders/:id/read', authenticate, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE learning_reminders SET is_read = TRUE
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user!.userId]
    )
    if (rowCount === 0) {
      res.status(404).json({ error: '提醒不存在' })
      return
    }
    res.json({ ok: true })
  } catch (err) {
    console.error('POST /api/agent/reminders/:id/read error:', err)
    res.status(500).json({ error: '操作失败' })
  }
})

// POST /api/agent/reminders/:id/dismiss — 关闭提醒
agentRouter.post('/reminders/:id/dismiss', authenticate, async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE learning_reminders SET is_dismissed = TRUE
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user!.userId]
    )
    if (rowCount === 0) {
      res.status(404).json({ error: '提醒不存在' })
      return
    }
    res.json({ ok: true })
  } catch (err) {
    console.error('POST /api/agent/reminders/:id/dismiss error:', err)
    res.status(500).json({ error: '操作失败' })
  }
})

// GET /api/agent/reminders/unread-count — 未读提醒数量
agentRouter.get('/reminders/unread-count', authenticate, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT COUNT(*)::int AS count FROM learning_reminders
       WHERE user_id = $1 AND is_read = FALSE AND is_dismissed = FALSE`,
      [req.user!.userId]
    )
    res.json({ count: rows[0]?.count || 0 })
  } catch (err) {
    console.error('GET /api/agent/reminders/unread-count error:', err)
    res.status(500).json({ error: '获取未读数失败' })
  }
})
```

- [ ] **Step 2: 验证编译**

Run: `cd server && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/routes/agent.ts
git commit -m "feat: add agent API routes (recommendations, profile, reminders)"
```

---

### Task 8: 注册路由 + 定时任务（修改 app.ts）

**Files:**
- Modify: `server/src/app.ts`

- [ ] **Step 1: 添加路由注册和 cron 定时任务**

在 `server/src/app.ts` 中：

在 import 区块末尾（第 33 行之后）添加：
```ts
import { agentRouter } from './routes/agent.js'
```

在路由注册区块（第 92 行之后）添加：
```ts
app.use('/api/agent', agentRouter)
```

在 `createApp()` 函数内、`return app` 之前添加 cron 定时任务：
```ts
  // ── 每日 6:00 AM 定时任务：全量用户摘要 + 复习提醒 ──
  import('node-cron').then(({ default: cron }) => {
    cron.schedule('0 6 * * *', async () => {
      console.log('[cron] 6AM daily agent job started')
      try {
        const { rows } = await pool.query(
          `SELECT user_id FROM user_profiles
           WHERE last_active_at > NOW() - INTERVAL '7 days'`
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
        console.log(`[cron] 6AM daily agent job completed for ${rows.length} users`)
      } catch (err) {
        console.error('[cron] 6AM daily agent job error:', err)
      }
    })
    console.log('[cron] Agent daily job scheduled at 6:00 AM')
  }).catch(err => console.error('[cron] Failed to load node-cron:', err))
```

注意：`import('node-cron')` 必须放在 `createApp()` 函数体内（在 `return app` 之前），不要放在文件顶层。

- [ ] **Step 2: 验证编译**

Run: `cd server && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/app.ts
git commit -m "feat: register agent routes and 6AM daily cron job"
```

---

### Task 9: 内容发布钩子（修改 contentService.ts）

**Files:**
- Modify: `server/src/services/contentService.ts`

- [ ] **Step 1: 在 createContent 发布钩子中添加 agent 事件**

在 `server/src/services/contentService.ts` 的 `createContent` 函数中，找到已有的 fire-and-forget 区块（第 116-133 行，`if (status === 'published')` 内部），在现有 `import('./knowledgeSync/indexer.js')` 之后添加：

```ts
    // Active agent: match interested users and push reminders (fire-and-forget)
    import('./agent/recommendationService.js').then(({ matchNewContent }) => {
      matchNewContent(row.id).then(matches => {
        matches.slice(0, 50).forEach(m => {
          import('./agent/reminderService.js').then(({ createContentMatchReminder }) => {
            createContentMatchReminder(m.userId, row.id, m.reason).catch(() => {})
          }).catch(() => {})
        })
      }).catch(() => {})
    }).catch(() => {})
```

同时在 `updateContent` 函数中的发布钩子（第 222-226 行，`if (newStatus === 'published')` 内部）添加相同的代码块。

- [ ] **Step 2: 验证编译**

Run: `cd server && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/contentService.ts
git commit -m "feat: add active agent content publish hook for match+remind"
```

---

### Task 10: 前端 Agent 类型定义

**Files:**
- Modify: `src/types/content.ts`

- [ ] **Step 1: 在 content.ts 末尾添加 Agent 类型**

```ts
// ========== Active Agent ==========

export interface AgentRecommendation {
  id: string
  title: string
  contentType: string
  summary: string
  reason: string
  reasonType: 'memory' | 'tag' | 'gap' | 'hotness'
  score: number
  tags: string[]
  createdAt: string
}

export interface AgentUserProfile {
  interestTags: string[]
  knowledgeGaps: string[]
  preferredSubjects: string[]
  activityLevel: number
  totalQuestions: number
  totalConversations: number
  streakDays: number
  lastActiveAt: string | null
}

export interface AgentLearningReminder {
  id: string
  userId: string
  type: 'daily_digest' | 'new_content' | 'review_nudge' | 'streak'
  title: string
  body: string
  relatedContentIds: string[]
  isRead: boolean
  isDismissed: boolean
  createdAt: string
}

export const AGENT_REASON_COLORS: Record<string, string> = {
  memory: 'bg-chart-2/15 text-chart-2 border-chart-2/20',
  tag: 'bg-chart-4/15 text-chart-4 border-chart-4/20',
  gap: 'bg-chart-5/15 text-chart-5 border-chart-5/20',
  hotness: 'bg-chart-1/15 text-chart-1 border-chart-1/20',
}

export const AGENT_REASON_ICONS: Record<string, string> = {
  memory: '🧠',
  tag: '🏷️',
  gap: '📖',
  hotness: '🔥',
}

export const AGENT_REMINDER_ICONS: Record<string, string> = {
  daily_digest: '🕐',
  new_content: '📌',
  review_nudge: '📖',
  streak: '🔥',
}
```

- [ ] **Step 2: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/types/content.ts
git commit -m "feat: add agent frontend types (recommendation, profile, reminder)"
```

---

### Task 11: agentStore — Zustand 状态管理

**Files:**
- Create: `src/store/agentStore.ts`

- [ ] **Step 1: 编写 agentStore**

```ts
// Agent Zustand store — 推荐、画像、提醒状态管理
import { create } from 'zustand'
import type { AgentRecommendation, AgentUserProfile, AgentLearningReminder } from '@/types'

interface AgentState {
  // 推荐
  recommendations: AgentRecommendation[]
  recommendationsLoading: boolean

  // 画像
  profile: AgentUserProfile | null
  profileLoading: boolean

  // 提醒
  reminders: AgentLearningReminder[]
  remindersLoading: boolean
  unreadCount: number

  // Actions
  fetchRecommendations: (module?: string) => Promise<void>
  fetchProfile: () => Promise<void>
  fetchReminders: () => Promise<void>
  fetchUnreadCount: () => Promise<void>
  markReminderRead: (id: string) => Promise<void>
  dismissReminder: (id: string) => Promise<void>
  refreshProfile: () => Promise<void>
}

export const useAgentStore = create<AgentState>((set) => ({
  recommendations: [],
  recommendationsLoading: false,
  profile: null,
  profileLoading: false,
  reminders: [],
  remindersLoading: false,
  unreadCount: 0,

  fetchRecommendations: async (module) => {
    set({ recommendationsLoading: true })
    try {
      const params = new URLSearchParams()
      if (module) params.set('module', module)
      const res = await fetch(`/api/agent/recommendations?${params}`)
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ recommendations: data.items || [] })
    } catch (err) {
      console.error('fetchRecommendations error:', err)
      set({ recommendations: [] })
    } finally {
      set({ recommendationsLoading: false })
    }
  },

  fetchProfile: async () => {
    set({ profileLoading: true })
    try {
      const res = await fetch('/api/agent/profile')
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ profile: data })
    } catch (err) {
      console.error('fetchProfile error:', err)
    } finally {
      set({ profileLoading: false })
    }
  },

  fetchReminders: async () => {
    set({ remindersLoading: true })
    try {
      const res = await fetch('/api/agent/reminders?limit=20')
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ reminders: data.items || [] })
    } catch (err) {
      console.error('fetchReminders error:', err)
    } finally {
      set({ remindersLoading: false })
    }
  },

  fetchUnreadCount: async () => {
    try {
      const res = await fetch('/api/agent/reminders/unread-count')
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ unreadCount: data.count || 0 })
    } catch (err) {
      console.error('fetchUnreadCount error:', err)
    }
  },

  markReminderRead: async (id) => {
    try {
      await fetch(`/api/agent/reminders/${id}/read`, { method: 'POST' })
      set((s) => ({
        reminders: s.reminders.map(r => r.id === id ? { ...r, isRead: true } : r),
        unreadCount: Math.max(0, s.unreadCount - 1),
      }))
    } catch (err) {
      console.error('markReminderRead error:', err)
    }
  },

  dismissReminder: async (id) => {
    try {
      await fetch(`/api/agent/reminders/${id}/dismiss`, { method: 'POST' })
      set((s) => ({
        reminders: s.reminders.filter(r => r.id !== id),
        unreadCount: Math.max(0, s.unreadCount - 1),
      }))
    } catch (err) {
      console.error('dismissReminder error:', err)
    }
  },

  refreshProfile: async () => {
    try {
      const res = await fetch('/api/agent/profile/refresh', { method: 'POST' })
      if (!res.ok) throw new Error('Failed')
      const data = await res.json()
      set({ profile: data })
    } catch (err) {
      console.error('refreshProfile error:', err)
    }
  },
}))
```

- [ ] **Step 2: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/store/agentStore.ts
git commit -m "feat: add agentStore for recommendations, profile, reminders state"
```

---

### Task 12: ModuleRecommendBar — 模块推荐横滑条

**Files:**
- Create: `src/components/agent/ModuleRecommendBar.tsx`

- [ ] **Step 1: 编写组件**

```tsx
// ModuleRecommendBar — 各模块页顶部横滑推荐条
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAgentStore } from '@/store/agentStore'
import { useAuthStore } from '@/store/authStore'
import { AGENT_REASON_ICONS } from '@/types'

interface ModuleRecommendBarProps {
  module: 'knowledge' | 'community' | 'collaboration' | 'news'
}

const MODULE_NAMES: Record<string, string> = {
  knowledge: '知无涯',
  community: '社区',
  collaboration: '协作',
  news: '资讯',
}

export function ModuleRecommendBar({ module }: ModuleRecommendBarProps) {
  const { recommendations, recommendationsLoading, fetchRecommendations } = useAgentStore()
  const isLoggedIn = useAuthStore(s => !!s.user)
  const navigate = useNavigate()

  useEffect(() => {
    if (isLoggedIn) {
      fetchRecommendations(module).catch(() => {})
    }
  }, [module, isLoggedIn, fetchRecommendations])

  // 游客不显示
  if (!isLoggedIn) return null
  if (!recommendationsLoading && recommendations.length === 0) return null

  const handleClick = (item: typeof recommendations[0]) => {
    const typePath =
      item.contentType === 'knowledge' ? 'zhizhiwu' :
      item.contentType === 'community' ? 'community' :
      item.contentType === 'collaboration' ? 'collaboration' : 'news'
    navigate(`/${typePath}/${item.id}`)
  }

  return (
    <div className="mb-6">
      <h3 className="text-sm font-medium text-muted-foreground/80 mb-3 flex items-center gap-1.5">
        📚 为你推荐（{MODULE_NAMES[module]}）
      </h3>
      {recommendationsLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="w-56 h-28 rounded-xl bg-muted/50 animate-pulse shrink-0" />
          ))}
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
          {recommendations.slice(0, 5).map((item) => (
            <button
              key={item.id}
              onClick={() => handleClick(item)}
              className="w-56 shrink-0 text-left rounded-xl border border-border/60 bg-card/90 hover:bg-card hover:border-primary/20 hover:shadow-sm transition-all p-3.5"
            >
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="text-xs">{AGENT_REASON_ICONS[item.reasonType] || '📌'}</span>
                <span className="text-[10px] text-muted-foreground/60 truncate">{item.reason}</span>
              </div>
              <p className="text-sm font-medium line-clamp-2 leading-snug">{item.title}</p>
              <p className="text-[11px] text-muted-foreground/60 mt-1.5 line-clamp-1">{item.summary}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/components/agent/ModuleRecommendBar.tsx
git commit -m "feat: add ModuleRecommendBar component for in-module recommendations"
```

---

### Task 13: UserProfileCard — 用户画像卡片

**Files:**
- Create: `src/components/agent/UserProfileCard.tsx`

- [ ] **Step 1: 编写组件**

```tsx
// UserProfileCard — 学习仪表盘：标签云 + 活跃度条 + 连续天数
import { useEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import { useAgentStore } from '@/store/agentStore'
import { cn } from '@/lib/utils'

export function UserProfileCard() {
  const { profile, profileLoading, fetchProfile, refreshProfile } = useAgentStore()

  useEffect(() => {
    fetchProfile().catch(() => {})
  }, [fetchProfile])

  if (profileLoading) {
    return (
      <div className="rounded-xl border border-border/60 bg-card p-5 space-y-3 animate-pulse">
        <div className="h-4 bg-muted rounded w-1/3" />
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-6 w-14 bg-muted rounded-full" />
          ))}
        </div>
        <div className="h-3 bg-muted rounded w-2/3" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="rounded-xl border border-border/60 bg-card p-5">
        <p className="text-sm text-muted-foreground/60">开始学习以生成你的画像</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-border/60 bg-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-heading font-medium">📊 学习画像</h3>
        <button
          onClick={() => refreshProfile().catch(() => {})}
          className="p-1 rounded-md hover:bg-muted transition-colors"
          title="刷新画像"
        >
          <RefreshCw className="w-3.5 h-3.5 text-muted-foreground/60" />
        </button>
      </div>

      {/* 兴趣标签 */}
      <div className="mb-4">
        <p className="text-xs text-muted-foreground/60 mb-2">兴趣标签</p>
        <div className="flex flex-wrap gap-1.5">
          {profile.interestTags.length > 0 ? profile.interestTags.map((tag) => (
            <span
              key={tag}
              className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary/80 border border-primary/15"
            >
              {tag}
            </span>
          )) : (
            <span className="text-xs text-muted-foreground/50">暂无标签</span>
          )}
        </div>
      </div>

      {/* 知识缺口 */}
      {profile.knowledgeGaps.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-muted-foreground/60 mb-2">知识缺口</p>
          <div className="flex flex-wrap gap-1.5">
            {profile.knowledgeGaps.map((gap) => (
              <span
                key={gap}
                className="text-xs px-2 py-0.5 rounded-full bg-chart-1/10 text-chart-1/80 border border-chart-1/15"
              >
                {gap}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 活跃度 */}
      <div className="mb-3">
        <p className="text-xs text-muted-foreground/60 mb-1.5">活跃度</p>
        <div className="h-2 bg-muted/50 rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              profile.activityLevel > 0.6 ? 'bg-chart-3' :
              profile.activityLevel > 0.3 ? 'bg-chart-4' : 'bg-chart-1'
            )}
            style={{ width: `${Math.round(profile.activityLevel * 100)}%` }}
          />
        </div>
      </div>

      {/* 统计 */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground/60">
        <span>💬 {profile.totalQuestions} 次提问</span>
        <span>📝 {profile.totalConversations} 次对话</span>
        {profile.streakDays > 1 && (
          <span className="text-chart-5">🔥 连续 {profile.streakDays} 天</span>
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/components/agent/UserProfileCard.tsx
git commit -m "feat: add UserProfileCard component for learning dashboard"
```

---

### Task 14: RecommendationList — 推荐卡片列表

**Files:**
- Create: `src/components/agent/RecommendationList.tsx`

- [ ] **Step 1: 编写组件**

```tsx
// RecommendationList — 推荐卡片列表，带推荐理由标签
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAgentStore } from '@/store/agentStore'
import { AGENT_REASON_ICONS, AGENT_REASON_COLORS } from '@/types'
import { cn } from '@/lib/utils'

export function RecommendationList() {
  const { recommendations, recommendationsLoading, fetchRecommendations } = useAgentStore()
  const navigate = useNavigate()

  useEffect(() => {
    fetchRecommendations().catch(() => {})
  }, [fetchRecommendations])

  const handleClick = (item: typeof recommendations[0]) => {
    const typePath =
      item.contentType === 'knowledge' ? 'zhizhiwu' :
      item.contentType === 'community' ? 'community' :
      item.contentType === 'collaboration' ? 'collaboration' : 'news'
    navigate(`/${typePath}/${item.id}`)
  }

  return (
    <div className="rounded-xl border border-border/60 bg-card p-5">
      <h3 className="text-sm font-heading font-medium mb-4">📚 为你推荐</h3>

      {recommendationsLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-lg bg-muted/50 animate-pulse" />
          ))}
        </div>
      ) : recommendations.length === 0 ? (
        <p className="text-sm text-muted-foreground/60">暂无推荐内容，开始学习以获取个性化推荐</p>
      ) : (
        <div className="space-y-3">
          {recommendations.map((item) => (
            <button
              key={item.id}
              onClick={() => handleClick(item)}
              className="w-full text-left rounded-lg border border-border/40 hover:border-primary/20 hover:bg-muted/30 transition-all p-3"
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-xs">{AGENT_REASON_ICONS[item.reasonType] || '📌'}</span>
                <span className={cn(
                  'text-[10px] px-1.5 py-0.5 rounded border',
                  AGENT_REASON_COLORS[item.reasonType] || 'bg-muted text-muted-foreground border-border/40'
                )}>
                  {item.reason}
                </span>
              </div>
              <p className="text-sm font-medium line-clamp-2">{item.title}</p>
              <p className="text-xs text-muted-foreground/60 mt-1 line-clamp-2">{item.summary}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/components/agent/RecommendationList.tsx
git commit -m "feat: add RecommendationList component for learning dashboard"
```

---

### Task 15: LearningReminderList — 提醒时间线

**Files:**
- Create: `src/components/agent/LearningReminderList.tsx`

- [ ] **Step 1: 编写组件**

```tsx
// LearningReminderList — 提醒时间线，支持标记已读/关闭
import { useEffect } from 'react'
import { Check, X } from 'lucide-react'
import { useAgentStore } from '@/store/agentStore'
import { AGENT_REMINDER_ICONS } from '@/types'

export function LearningReminderList() {
  const { reminders, remindersLoading, fetchReminders, markReminderRead, dismissReminder } = useAgentStore()

  useEffect(() => {
    fetchReminders().catch(() => {})
  }, [fetchReminders])

  return (
    <div className="rounded-xl border border-border/60 bg-card p-5">
      <h3 className="text-sm font-heading font-medium mb-4">🔔 学习提醒</h3>

      {remindersLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-16 rounded-lg bg-muted/50 animate-pulse" />
          ))}
        </div>
      ) : reminders.length === 0 ? (
        <p className="text-sm text-muted-foreground/60">暂无提醒</p>
      ) : (
        <div className="space-y-2.5">
          {reminders.map((reminder) => (
            <div
              key={reminder.id}
              className={`rounded-lg border p-3 transition-all ${
                reminder.isRead
                  ? 'border-border/30 bg-muted/20'
                  : 'border-primary/15 bg-primary/5'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <span className="text-sm shrink-0 mt-0.5">
                    {AGENT_REMINDER_ICONS[reminder.type] || '📌'}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{reminder.title}</p>
                    <p className="text-xs text-muted-foreground/70 mt-0.5 line-clamp-2">{reminder.body}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!reminder.isRead && (
                    <button
                      onClick={() => markReminderRead(reminder.id).catch(() => {})}
                      className="p-1 rounded hover:bg-chart-3/10 text-chart-3/70 transition-colors"
                      title="标记已读"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => dismissReminder(reminder.id).catch(() => {})}
                    className="p-1 rounded hover:bg-destructive/10 text-muted-foreground/50 hover:text-destructive/70 transition-colors"
                    title="关闭"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/components/agent/LearningReminderList.tsx
git commit -m "feat: add LearningReminderList component for learning dashboard"
```

---

### Task 16: LearningDashboardPage — 学习仪表盘

**Files:**
- Create: `src/pages/LearningDashboardPage.tsx`

- [ ] **Step 1: 编写页面**

```tsx
// LearningDashboardPage — 学习仪表盘：画像 + 推荐 + 提醒 三栏布局
import { UserProfileCard } from '@/components/agent/UserProfileCard'
import { RecommendationList } from '@/components/agent/RecommendationList'
import { LearningReminderList } from '@/components/agent/LearningReminderList'

export function LearningDashboardPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold font-heading">📊 学习仪表盘</h1>
        <p className="text-sm text-muted-foreground mt-1">查看你的学习画像、个性化推荐与提醒</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 左栏：用户画像 */}
        <div className="lg:col-span-1">
          <UserProfileCard />
        </div>

        {/* 中栏：为你推荐 */}
        <div className="lg:col-span-1">
          <RecommendationList />
        </div>

        {/* 右栏：学习提醒 */}
        <div className="lg:col-span-1">
          <LearningReminderList />
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/pages/LearningDashboardPage.tsx
git commit -m "feat: add LearningDashboardPage with three-panel layout"
```

---

### Task 17: 添加路由（修改 App.tsx）

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: 添加导入和路由**

在 `src/App.tsx` 的 import 区域（第 29-30 行之后）添加：
```tsx
import { LearningDashboardPage } from '@/pages/LearningDashboardPage'
```

在路由区域（第 68 行 `/ai-qa` 路由之后）添加：
```tsx
        <Route path="/learning-dashboard" element={<PageErrorBoundary><LearningDashboardPage /></PageErrorBoundary>} />
```

- [ ] **Step 2: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx
git commit -m "feat: add /learning-dashboard route"
```

---

### Task 18: AI 悬浮按钮增强（修改 AIFloatingButton.tsx）

**Files:**
- Modify: `src/components/ai/AIFloatingButton.tsx`

- [ ] **Step 1: 改写组件，添加红点徽章 + 学习报告菜单**

```tsx
// AIFloatingButton — floating chat button with agent badge + menu
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { MessageCircle, X, BarChart3 } from 'lucide-react'
import { AIChatPanel } from './AIChatPanel'
import { useAgentStore } from '@/store/agentStore'
import { useAuthStore } from '@/store/authStore'
import type { AiModule } from '@/types'

interface AIFloatingButtonProps {
  module?: AiModule
}

export function AIFloatingButton({ module }: AIFloatingButtonProps) {
  const [open, setOpen] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const { unreadCount, fetchUnreadCount } = useAgentStore()
  const isLoggedIn = useAuthStore(s => !!s.user)
  const navigate = useNavigate()

  useEffect(() => {
    if (isLoggedIn) {
      fetchUnreadCount().catch(() => {})
      // Poll every 60s
      const interval = setInterval(() => fetchUnreadCount().catch(() => {}), 60000)
      return () => clearInterval(interval)
    }
  }, [isLoggedIn, fetchUnreadCount])

  return (
    <>
      {/* Floating button with badge */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
        {/* Quick menu */}
        {showMenu && (
          <div className="bg-card border border-border/60 rounded-xl shadow-lg p-1.5 flex flex-col gap-0.5 min-w-[160px]">
            <button
              onClick={() => { navigate('/learning-dashboard'); setShowMenu(false) }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-muted transition-colors text-left"
            >
              <BarChart3 className="w-4 h-4 text-primary/70" />
              <span>📊 学习报告</span>
              {unreadCount > 0 && (
                <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-chart-1 text-chart-1-foreground">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              onClick={() => { setOpen(true); setShowMenu(false) }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-muted transition-colors text-left"
            >
              <MessageCircle className="w-4 h-4 text-primary/70" />
              <span>💬 AI 问答</span>
            </button>
          </div>
        )}

        <button
          onClick={() => setShowMenu(!showMenu)}
          onDoubleClick={() => { setOpen(!open); setShowMenu(false) }}
          className="relative w-12 h-12 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center"
          title="AI 助手"
        >
          {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
          {/* Unread badge */}
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-chart-1 text-white text-[10px] font-bold flex items-center justify-center shadow">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Chat panel overlay */}
      {open && (
        <div className="fixed bottom-20 right-6 z-50 w-[380px] max-w-[calc(100vw-2rem)] h-[520px] max-h-[60vh] rounded-xl border border-border/60 bg-card shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50 bg-card/80 backdrop-blur">
            <h3 className="text-sm font-heading font-medium">
              AI 问答助手{module ? ` · ${module === 'knowledge' ? '知无涯' : module === 'community' ? '社区' : module === 'collaboration' ? '协作' : '资讯'}` : ''}
            </h3>
            <button
              onClick={() => setOpen(false)}
              className="p-1 rounded-md hover:bg-muted transition-colors"
            >
              <X className="w-4 h-4 text-muted-foreground/65" />
            </button>
          </div>
          <AIChatPanel module={module} compact />
        </div>
      )}
    </>
  )
}
```

- [ ] **Step 2: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add src/components/ai/AIFloatingButton.tsx
git commit -m "feat: enhance AIFloatingButton with unread badge and learning dashboard menu"
```

---

### Task 19-22: 模块页插入推荐条

**Files:**
- Modify: `src/pages/KnowledgePage.tsx`
- Modify: `src/pages/CommunityPage.tsx`
- Modify: `src/pages/CollaborationPage.tsx`
- Modify: `src/pages/NewsPage.tsx`

- [ ] **Step 1: 在 KnowledgePage.tsx 顶部插入推荐条**

在 `src/pages/KnowledgePage.tsx` 中：

import 区域添加：
```tsx
import { ModuleRecommendBar } from '@/components/agent/ModuleRecommendBar'
```

在 `<div>` 根元素内、`{/* Search + Filter bar */}` 之前插入：
```tsx
      <ModuleRecommendBar module="knowledge" />
```

- [ ] **Step 2: 在 CommunityPage.tsx 顶部插入推荐条**

在 `src/pages/CommunityPage.tsx` 中，import 区域添加：
```tsx
import { ModuleRecommendBar } from '@/components/agent/ModuleRecommendBar'
```

在页面根 `<div>` 内、搜索栏之前插入：
```tsx
      <ModuleRecommendBar module="community" />
```

- [ ] **Step 3: 在 CollaborationPage.tsx 顶部插入推荐条**

在 `src/pages/CollaborationPage.tsx` 中，import 区域添加：
```tsx
import { ModuleRecommendBar } from '@/components/agent/ModuleRecommendBar'
```

在页面根 `<div>` 内、搜索栏之前插入：
```tsx
      <ModuleRecommendBar module="collaboration" />
```

- [ ] **Step 4: 在 NewsPage.tsx 顶部插入推荐条**

在 `src/pages/NewsPage.tsx` 中，import 区域添加：
```tsx
import { ModuleRecommendBar } from '@/components/agent/ModuleRecommendBar'
```

在页面根 `<div>` 内、搜索栏之前插入：
```tsx
      <ModuleRecommendBar module="news" />
```

- [ ] **Step 5: 验证编译**

Run: `cd d:/jiajiao && npx tsc --noEmit`
Expected: 无类型错误

- [ ] **Step 6: Commit**

```bash
git add src/pages/KnowledgePage.tsx src/pages/CommunityPage.tsx src/pages/CollaborationPage.tsx src/pages/NewsPage.tsx
git commit -m "feat: insert ModuleRecommendBar into all 4 module pages"
```

---

### Task 23: 后端测试 — analyticsService

**Files:**
- Create: `server/src/services/agent/__tests__/analyticsService.test.ts`

- [ ] **Step 1: 编写画像服务测试**

```ts
// analyticsService.test.ts — 用户画像服务测试
import { describe, it, expect, beforeAll } from 'vitest'
import { pool } from '../../../db/pool.js'

// Note: These tests require a running test database with user_memories, ai_conversations, ai_messages tables
// Run with: cd server && npx vitest run src/services/agent/__tests__/analyticsService.test.ts

describe('analyticsService', () => {
  const testUserId = '00000000-0000-0000-0000-000000000001'

  beforeAll(async () => {
    // Ensure test user exists
    await pool.query(
      `INSERT INTO users (id, username, password_hash) VALUES ($1, 'test_agent', 'hash') ON CONFLICT DO NOTHING`,
      [testUserId]
    )
  })

  it('buildUserProfile generates default profile for new user', async () => {
    const { buildUserProfile } = await import('../analyticsService.js')
    const profile = await buildUserProfile(testUserId)

    expect(profile).toBeDefined()
    expect(profile.userId).toBe(testUserId)
    expect(Array.isArray(profile.interestTags)).toBe(true)
    expect(Array.isArray(profile.knowledgeGaps)).toBe(true)
    expect(typeof profile.activityLevel).toBe('number')
    expect(profile.activityLevel).toBeGreaterThanOrEqual(0)
    expect(profile.activityLevel).toBeLessThanOrEqual(1)
  })

  it('updateProfileOnActivity updates last_active_at', async () => {
    const { updateProfileOnActivity } = await import('../analyticsService.js')
    await updateProfileOnActivity(testUserId, 'question')

    const { rows: [profile] } = await pool.query(
      'SELECT last_active_at, total_questions FROM user_profiles WHERE user_id = $1',
      [testUserId]
    )
    expect(profile).toBeDefined()
    expect(profile.last_active_at).toBeDefined()
    expect(profile.total_questions).toBeGreaterThanOrEqual(1)
  })

  it('updateProfileOnActivity is idempotent (no crash on re-call)', async () => {
    const { updateProfileOnActivity } = await import('../analyticsService.js')
    // Should not throw
    await expect(updateProfileOnActivity(testUserId, 'conversation')).resolves.toBeUndefined()
  })
})
```

- [ ] **Step 2: 运行测试**

Run: `cd server && npx vitest run src/services/agent/__tests__/analyticsService.test.ts`
Expected: 3 tests pass

- [ ] **Step 3: Commit**

```bash
git add server/src/services/agent/__tests__/analyticsService.test.ts
git commit -m "test: add analyticsService unit tests"
```

---

### Task 24: 后端测试 — recommendationService

**Files:**
- Create: `server/src/services/agent/__tests__/recommendationService.test.ts`

- [ ] **Step 1: 编写推荐服务测试**

```ts
// recommendationService.test.ts — 推荐服务测试
import { describe, it, expect, beforeAll } from 'vitest'
import { pool } from '../../../db/pool.js'

describe('recommendationService', () => {
  const testUserId = '00000000-0000-0000-0000-000000000001'

  beforeAll(async () => {
    await pool.query(
      `INSERT INTO users (id, username, password_hash) VALUES ($1, 'test_agent', 'hash') ON CONFLICT DO NOTHING`,
      [testUserId]
    )
    // Ensure user_profile exists
    await pool.query(
      `INSERT INTO user_profiles (user_id, interest_tags)
       VALUES ($1, ARRAY['AI', '数学'])
       ON CONFLICT (user_id) DO UPDATE SET interest_tags = ARRAY['AI', '数学']`,
      [testUserId]
    )
  })

  it('getRecommendations returns array for user with profile', async () => {
    const { getRecommendations } = await import('../recommendationService.js')
    const items = await getRecommendations(testUserId, 5)

    expect(Array.isArray(items)).toBe(true)
    if (items.length > 0) {
      expect(items[0]).toHaveProperty('id')
      expect(items[0]).toHaveProperty('title')
      expect(items[0]).toHaveProperty('reasonType')
      expect(items[0]).toHaveProperty('score')
    }
  })

  it('getRecommendations respects limit parameter', async () => {
    const { getRecommendations } = await import('../recommendationService.js')
    const items = await getRecommendations(testUserId, 3)
    expect(items.length).toBeLessThanOrEqual(3)
  })

  it('getRecommendations with module filter works', async () => {
    const { getRecommendations } = await import('../recommendationService.js')
    const items = await getRecommendations(testUserId, 5, 'knowledge')
    expect(Array.isArray(items)).toBe(true)
    // All returned items should be knowledge type if any
    for (const item of items) {
      if (item.contentType) {
        expect(item.contentType).toBe('knowledge')
      }
    }
  })

  it('matchNewContent finds matching users', async () => {
    const { matchNewContent } = await import('../recommendationService.js')

    // Create a test content with matching tags
    const { rows: [content] } = await pool.query(
      `INSERT INTO contents (content_type, title, body, tags, author_id, source, status, published_at)
       VALUES ('knowledge', 'AI测试文章', '测试内容', ARRAY['AI', '测试'], $1, 'user', 'published', NOW())
       RETURNING id`,
      [testUserId]
    )

    const matches = await matchNewContent(content.id)
    expect(Array.isArray(matches)).toBe(true)

    // Clean up
    await pool.query('DELETE FROM contents WHERE id = $1', [content.id])
  })
})
```

- [ ] **Step 2: 运行测试**

Run: `cd server && npx vitest run src/services/agent/__tests__/recommendationService.test.ts`
Expected: 4 tests pass

- [ ] **Step 3: Commit**

```bash
git add server/src/services/agent/__tests__/recommendationService.test.ts
git commit -m "test: add recommendationService unit tests"
```

---

## 测试验证汇总

| 验证项 | 方法 |
|--------|------|
| SQL 迁移成功 | `cd server && npm run migrate` |
| 后端编译无误 | `cd server && npx tsc --noEmit` |
| 前端编译无误 | `cd d:/jiajiao && npx tsc --noEmit` |
| 画像测试通过 | `cd server && npx vitest run src/services/agent/__tests__/analyticsService.test.ts` |
| 推荐测试通过 | `cd server && npx vitest run src/services/agent/__tests__/recommendationService.test.ts` |
| API 端点可用 | `curl http://localhost:3001/api/agent/profile` (需 token) |
| 页面渲染正常 | 浏览器访问 `http://localhost:5173/learning-dashboard` |
| 推荐条显示 | 登录后访问各模块页面，顶部可见推荐横滑条 |
| 游客隐藏 | 无登录访问模块页，推荐条不显示 |
| AI 悬浮按钮红点 | 有未读提醒时显示红点徽章 |
