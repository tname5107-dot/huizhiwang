# 知识库深度增强 + AI 记忆系统 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为汇知网 AI 问答系统增加结构化摘要、追问链解析、章节定位、三层记忆（会话/跨会话/知识图谱）

**Architecture:** 新增 3 张表（user_memories + knowledge_edges + ALTER 现有表），4 个新服务（structureParser → memoryRetriever → memoryWriter → contextBuilder），contextBuilder 接管 ragEngine 的 prompt 组装逻辑，记忆写入为 fire-and-forget 不阻塞 chat 响应。

**Tech Stack:** TypeScript, Express 4, PostgreSQL (Neon), pgvector HNSW, OpenAI embedding (text-embedding-3-small 1024d), DeepSeek chat, Zustand, React 19

---

## 文件结构

```
新建:
  server/sql/026_user_memories.sql
  server/sql/027_knowledge_edges.sql
  server/sql/028_ai_messages_context.sql
  server/src/services/ai/structureParser.ts
  server/src/services/ai/memoryRetriever.ts
  server/src/services/ai/memoryWriter.ts
  server/src/services/ai/contextBuilder.ts
  server/src/services/ai/__tests__/structureParser.test.ts
  server/src/services/ai/__tests__/memoryRetriever.test.ts
  src/components/ai/AIContextIndicator.tsx

修改:
  server/src/services/ai/ragEngine.ts            — 委托给 contextBuilder
  server/src/routes/ai.ts                        — contextBuilder + 响应新字段
  server/src/services/ai/chunker.ts              — 支持 headingPath
  server/src/services/knowledgeSync/indexer.ts   — 索引时解析结构
  src/store/aiStore.ts                           — contextState + suggestedFollowUps
  src/components/ai/AIAnswerCard.tsx             — 结构化摘要 + 头像替换
  src/components/ai/AIChatPanel.tsx              — ContextIndicator + followUp 按钮
  src/types/content.ts                           — 新类型
```

---

### Task 1: 数据库迁移 — user_memories 表

**Files:**
- Create: `server/sql/026_user_memories.sql`
- Reference: `server/sql/021_knowledge_chunks.sql` (HNSW pattern), `server/sql/023_ai_messages.sql` (table pattern)

- [ ] **Step 1: 编写迁移 SQL**

```sql
-- 026_user_memories: AI 跨会话用户记忆库
CREATE TABLE IF NOT EXISTS user_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  embedding VECTOR(1024),
  source_type VARCHAR(32) DEFAULT 'conversation',
  source_id UUID,
  memory_type VARCHAR(32) DEFAULT 'topic',
  importance REAL DEFAULT 0.5,
  access_count INT DEFAULT 0,
  last_accessed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_memories_user_id ON user_memories(user_id);
CREATE INDEX IF NOT EXISTS idx_user_memories_embedding ON user_memories
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 200);
CREATE INDEX IF NOT EXISTS idx_user_memories_type ON user_memories(memory_type);
```

- [ ] **Step 2: 执行迁移**

Run: `npx tsx server/src/db/migrate.ts`
Expected: 表创建成功，3个索引就位

- [ ] **Step 3: 验证表结构**

Run: `npx tsx -e "import { pool } from './server/src/db/pool.js'; pool.query('SELECT column_name, data_type FROM information_schema.columns WHERE table_name = \'user_memories\' ORDER BY ordinal_position').then(r => console.table(r.rows)).then(() => pool.end())"`
Expected: 显示 13 个字段

- [ ] **Step 4: Commit**

```bash
git add server/sql/026_user_memories.sql
git commit -m "feat: add user_memories table with HNSW index for cross-session AI memory"
```

---

### Task 2: 数据库迁移 — knowledge_edges 表

**Files:**
- Create: `server/sql/027_knowledge_edges.sql`

- [ ] **Step 1: 编写迁移 SQL**

```sql
-- 027_knowledge_edges: 内容↔问题↔用户 知识关联图
CREATE TABLE IF NOT EXISTS knowledge_edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type VARCHAR(32) NOT NULL,
  source_id UUID NOT NULL,
  target_type VARCHAR(32) NOT NULL,
  target_id UUID NOT NULL,
  edge_type VARCHAR(32) NOT NULL,
  weight REAL DEFAULT 0.5,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_edges_source ON knowledge_edges(source_type, source_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_edges_target ON knowledge_edges(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_edges_edge_type ON knowledge_edges(edge_type);
```

- [ ] **Step 2: 执行迁移**

Run: `npx tsx server/src/db/migrate.ts`
Expected: 表创建成功

- [ ] **Step 3: 验证**

Run: `npx tsx -e "import { pool } from './server/src/db/pool.js'; pool.query('SELECT column_name, data_type FROM information_schema.columns WHERE table_name = \'knowledge_edges\' ORDER BY ordinal_position').then(r => console.table(r.rows)).then(() => pool.end())"`
Expected: 显示 9 个字段

- [ ] **Step 4: Commit**

```bash
git add server/sql/027_knowledge_edges.sql
git commit -m "feat: add knowledge_edges table for content-question-user knowledge graph"
```

---

### Task 3: 数据库迁移 — ai_messages / ai_conversations 增强

**Files:**
- Create: `server/sql/028_ai_messages_context.sql`

- [ ] **Step 1: 编写迁移 SQL**

```sql
-- 028_ai_messages_context: AI 消息上下文状态 + 对话锚定
ALTER TABLE ai_messages
  ADD COLUMN IF NOT EXISTS context_state JSONB DEFAULT NULL;

ALTER TABLE ai_conversations
  ADD COLUMN IF NOT EXISTS context_content_id UUID DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS context_type VARCHAR(32) DEFAULT NULL;
```

- [ ] **Step 2: 执行迁移**

Run: `npx tsx server/src/db/migrate.ts`
Expected: ALTER TABLE 成功（幂等 IF NOT EXISTS）

- [ ] **Step 3: 验证**

Run: `npx tsx -e "import { pool } from './server/src/db/pool.js'; pool.query(\"SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'ai_messages' AND column_name = 'context_state'\").then(r => console.log(r.rows)); pool.query(\"SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'ai_conversations' AND column_name IN ('context_content_id', 'context_type')\").then(r => console.table(r.rows)).then(() => pool.end())"`
Expected: 3 列均存在

- [ ] **Step 4: Commit**

```bash
git add server/sql/028_ai_messages_context.sql
git commit -m "feat: add context_state to ai_messages and context anchors to ai_conversations"
```

---

### Task 4: structureParser — 文章结构解析器

**Files:**
- Create: `server/src/services/ai/structureParser.ts`
- Test: `server/src/services/ai/__tests__/structureParser.test.ts`

- [ ] **Step 1: 编写测试文件**

```ts
// server/src/services/ai/__tests__/structureParser.test.ts
import { describe, it, expect } from 'vitest'
import { parseStructure, resolveChapterRef } from '../structureParser.js'

const SAMPLE_MARKDOWN = `# 高等数学入门

前言概述...

## 第一章：函数与极限

### 1.1 函数的概念

函数是数学中最重要的概念之一...

### 1.2 极限的定义

极限是微积分的基石...

## 第二章：导数的几何意义

### 2.1 导数的定义

导数描述了函数在某点的瞬时变化率...

## 第三章：微分中值定理

罗尔定理、拉格朗日中值定理...`

describe('parseStructure', () => {
  it('extracts chapter headings from markdown', () => {
    const chapters = parseStructure(SAMPLE_MARKDOWN)
    expect(chapters.length).toBeGreaterThanOrEqual(3)
    expect(chapters[0].heading).toContain('第一章')
    expect(chapters[0].level).toBe(2)
    expect(chapters[0].chapterNumber).toBe(1)
  })

  it('extracts sub-sections (### level 3)', () => {
    const chapters = parseStructure(SAMPLE_MARKDOWN)
    const subSections = chapters.filter(c => c.level === 3)
    expect(subSections.length).toBeGreaterThanOrEqual(2)
    expect(subSections[0].heading).toContain('1.1')
  })

  it('returns empty array for text without headings', () => {
    const chapters = parseStructure('只是一段普通文字，没有标题。')
    expect(chapters).toEqual([])
  })

  it('handles empty string', () => {
    const chapters = parseStructure('')
    expect(chapters).toEqual([])
  })

  it('assigns correct chapter numbers by level', () => {
    const chapters = parseStructure('## A\n## B\n## C')
    expect(chapters[0].chapterNumber).toBe(1)
    expect(chapters[1].chapterNumber).toBe(2)
    expect(chapters[2].chapterNumber).toBe(3)
  })
})

describe('resolveChapterRef', () => {
  it('resolves "第二章" to the correct chapter', () => {
    const chapters = parseStructure(SAMPLE_MARKDOWN)
    const resolved = resolveChapterRef(chapters, '第二章')
    expect(resolved).not.toBeNull()
    expect(resolved!.heading).toContain('导数的几何意义')
  })

  it('resolves "第1章" to the correct chapter', () => {
    const chapters = parseStructure(SAMPLE_MARKDOWN)
    const resolved = resolveChapterRef(chapters, '第1章')
    expect(resolved).not.toBeNull()
    expect(resolved!.heading).toContain('函数与极限')
  })

  it('returns null for non-matching reference', () => {
    const chapters = parseStructure(SAMPLE_MARKDOWN)
    const resolved = resolveChapterRef(chapters, '第十章')
    expect(resolved).toBeNull()
  })

  it('returns null when chapters array is empty', () => {
    const resolved = resolveChapterRef([], '第二章')
    expect(resolved).toBeNull()
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run server/src/services/ai/__tests__/structureParser.test.ts`
Expected: 全部 FAIL（文件不存在）

- [ ] **Step 3: 实现 structureParser.ts**

```ts
// server/src/services/ai/structureParser.ts
// 解析 Markdown 标题层级，建立章节→chunk 的映射关系
// 追问解析用：用户说"第二章"→ 找到 headingLevel=2 的第二个标题

export interface ChapterInfo {
  heading: string
  level: number        // 2=##, 3=###, 4=####
  chapterNumber: number // 同级别序号（1-based）
  startOffset: number
  endOffset: number
}

/**
 * Parse markdown headings to extract chapter structure.
 * Recognizes ##, ###, #### level headings.
 * Returns chapters ordered by appearance with per-level numbering.
 */
export function parseStructure(text: string): ChapterInfo[] {
  if (!text?.trim()) return []

  const headingRegex = /^(#{2,4})\s+(.+)$/gm
  const chapters: ChapterInfo[] = []
  const counters: Record<number, number> = {} // level → current number
  let match: RegExpExecArray | null

  while ((match = headingRegex.exec(text)) !== null) {
    const level = match[1].length
    const heading = match[2].trim()
    const startOffset = match.index

    counters[level] = (counters[level] || 0) + 1

    // Compute endOffset: next heading or end of text
    // We'll resolve end offsets after collecting all headings
    chapters.push({
      heading,
      level,
      chapterNumber: counters[level],
      startOffset,
      endOffset: text.length, // temporary, resolved next
    })
  }

  // Resolve end offsets
  for (let i = 0; i < chapters.length; i++) {
    if (i + 1 < chapters.length) {
      chapters[i].endOffset = chapters[i + 1].startOffset
    } else {
      chapters[i].endOffset = text.length
    }
  }

  return chapters
}

/**
 * Resolve a user's chapter reference (e.g. "第二章", "第3章") to a ChapterInfo.
 * Returns null if the reference doesn't match any chapter in the structure.
 */
export function resolveChapterRef(
  chapters: ChapterInfo[],
  ref: string
): ChapterInfo | null {
  if (!chapters.length) return null

  // Match "第X章" or "第 X 章" pattern, supports Chinese and Arabic numerals
  const chineseNums: Record<string, number> = {
    '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
    '六': 6, '七': 7, '八': 8, '九': 9, '十': 10,
  }

  const match = ref.match(/第\s*([0-9零一二三四五六七八九十]+)\s*章/)
  if (!match) return null

  const numStr = match[1]
  let targetNum: number

  if (/^\d+$/.test(numStr)) {
    targetNum = parseInt(numStr, 10)
  } else {
    targetNum = chineseNums[numStr] ?? -1
  }

  if (targetNum < 1) return null

  // Find the chapter with matching number at level 2
  const chapter = chapters.find(
    c => c.level === 2 && c.chapterNumber === targetNum
  )
  return chapter || null
}

/**
 * Get the heading path for a given position in the text.
 * Returns array like ["第一章：函数与极限", "1.1 函数的概念"]
 */
export function getHeadingPath(
  chapters: ChapterInfo[],
  offset: number
): string[] {
  const path: string[] = []
  for (const ch of chapters) {
    if (ch.startOffset <= offset && offset < ch.endOffset) {
      // Remove lower-level entries that are no longer relevant
      path.length = ch.level - 2 // reset to current depth
      path.push(ch.heading)
    }
  }
  return path
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run server/src/services/ai/__tests__/structureParser.test.ts`
Expected: 全部 PASS（10 个测试）

- [ ] **Step 5: Commit**

```bash
git add server/src/services/ai/structureParser.ts server/src/services/ai/__tests__/structureParser.test.ts
git commit -m "feat: add structureParser for markdown chapter parsing and follow-up reference resolution"
```

---

### Task 5: memoryRetriever — 记忆检索器

**Files:**
- Create: `server/src/services/ai/memoryRetriever.ts`

- [ ] **Step 1: 实现 memoryRetriever.ts**

```ts
// server/src/services/ai/memoryRetriever.ts
// 三种检索方法，在每次 chat 请求时依次调用：
// 1. getSessionContext — 当前对话的上下文状态
// 2. getCrossSessionMemories — 用户历史上的相关记忆（向量搜索）
// 3. getKnowledgeEdges — 跟当前内容有关联的知识边

import { pool } from '../../db/pool.js'
import { getLLMProvider } from './llmProvider/factory.js'

export interface ContextState {
  contentId: string
  contentTitle: string
  currentChapter?: number
  chapterTitle?: string
  discussedChapters: number[]
  lastReferencedChapter?: number
}

export interface UserMemory {
  id: string
  content: string
  sourceType: string
  memoryType: 'topic' | 'fact' | 'preference' | 'question'
  importance: number
  similarity: number
  createdAt: string
}

export interface KnowledgeEdge {
  id: string
  sourceType: string
  sourceId: string
  targetType: string
  targetId: string
  edgeType: 'references' | 'discusses' | 'answers' | 'similar_to'
  weight: number
  metadata: Record<string, unknown>
}

/**
 * Get the current context state for a conversation.
 * Reads the most recent ai_message with non-null context_state.
 */
export async function getSessionContext(
  convId: string
): Promise<ContextState | null> {
  const { rows } = await pool.query(
    `SELECT context_state FROM ai_messages
     WHERE conversation_id = $1 AND context_state IS NOT NULL
     ORDER BY created_at DESC LIMIT 1`,
    [convId]
  )
  if (!rows.length || !rows[0].context_state) return null

  const cs = rows[0].context_state as ContextState
  return {
    contentId: cs.contentId,
    contentTitle: cs.contentTitle,
    currentChapter: cs.currentChapter,
    chapterTitle: cs.chapterTitle,
    discussedChapters: cs.discussedChapters || [],
    lastReferencedChapter: cs.lastReferencedChapter,
  }
}

/**
 * Search user_memories for memories related to the current query.
 * Uses pgvector cosine similarity search.
 */
export async function getCrossSessionMemories(
  userId: string,
  queryEmbedding: number[],
  topK: number = 5
): Promise<UserMemory[]> {
  const { rows } = await pool.query(
    `SELECT id, content, source_type AS "sourceType", memory_type AS "memoryType",
            importance,
            1 - (embedding <=> $1::vector) AS similarity,
            created_at AS "createdAt"
     FROM user_memories
     WHERE user_id = $2 AND embedding IS NOT NULL
     ORDER BY embedding <=> $1::vector
     LIMIT $3`,
    [formatVector(queryEmbedding), userId, topK]
  )
  return rows
}

/**
 * Get knowledge edges related to a content item.
 * Finds edges where the content is source or target.
 */
export async function getKnowledgeEdges(
  contentId: string
): Promise<KnowledgeEdge[]> {
  const { rows } = await pool.query(
    `SELECT id, source_type AS "sourceType", source_id AS "sourceId",
            target_type AS "targetType", target_id AS "targetId",
            edge_type AS "edgeType", weight, metadata
     FROM knowledge_edges
     WHERE (source_type = 'content' AND source_id = $1)
        OR (target_type = 'content' AND target_id = $1)
     ORDER BY weight DESC
     LIMIT 20`,
    [contentId]
  )
  return rows
}

/**
 * Get knowledge edges for a user (questions they asked, discussions they were in).
 */
export async function getKnowledgeEdgesForUser(
  userId: string
): Promise<KnowledgeEdge[]> {
  const { rows } = await pool.query(
    `SELECT id, source_type AS "sourceType", source_id AS "sourceId",
            target_type AS "targetType", target_id AS "targetId",
            edge_type AS "edgeType", weight, metadata
     FROM knowledge_edges
     WHERE (source_type = 'user' AND source_id = $1)
        OR (target_type = 'user' AND target_id = $1)
     ORDER BY weight DESC
     LIMIT 20`,
    [userId]
  )
  return rows
}

/** Format a number array as a pgvector literal: [0.1,0.2,0.3] */
function formatVector(embedding: number[]): string {
  return `[${embedding.join(',')}]`
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/ai/memoryRetriever.ts
git commit -m "feat: add memoryRetriever with session context, cross-session memory, and knowledge edge retrieval"
```

---

### Task 6: memoryWriter — 记忆写入器

**Files:**
- Create: `server/src/services/ai/memoryWriter.ts`

- [ ] **Step 1: 实现 memoryWriter.ts**

```ts
// server/src/services/ai/memoryWriter.ts
// 所有写入均为 fire-and-forget，不阻塞 /api/ai/chat 响应
// 职责：
// - writeMemory: 从 AI 回答中提取知识点，写入 user_memories
// - writeKnowledgeEdge: 写入知识边
// - updateContextState: 更新 ai_messages.context_state
// - boostMemory: 用户反馈后更新记忆权重

import { pool } from '../../db/pool.js'
import { getLLMProvider } from './llmProvider/factory.js'
import type { ContextState } from './memoryRetriever.js'

/**
 * Extract a knowledge point from a Q&A and write to user_memories.
 * Uses LLM to summarize the "what did user learn" into a short fact,
 * then embeds and stores it.
 */
export async function writeMemory(
  userId: string,
  question: string,
  answer: string,
  contextState?: ContextState | null,
  sourceId?: string,
  sourceType: string = 'conversation'
): Promise<void> {
  try {
    const llm = getLLMProvider()

    // Extract a concise knowledge fact from the Q&A
    const extractResp = await llm.chat([
      {
        role: 'system',
        content: '从以下问答中提取一句简洁的知识点（不超过50字）。只返回知识点本身，不要额外解释。',
      },
      {
        role: 'user',
        content: `问题: ${question}\n回答: ${answer.slice(0, 500)}`,
      },
    ], { temperature: 0.1, maxTokens: 80 })

    const fact = extractResp.content.trim()
    if (!fact || fact.length < 3) return

    // Embed the fact
    const embedding = await llm.embed(fact)

    // Determine memory type
    const memoryType = question.includes('?') || question.includes('？')
      ? 'question'
      : 'topic'

    await pool.query(
      `INSERT INTO user_memories (user_id, content, embedding, source_type, source_id, memory_type)
       VALUES ($1, $2, $3::vector, $4, $5, $6)`,
      [userId, fact, formatVector(embedding), sourceType, sourceId || null, memoryType]
    )
  } catch (err) {
    // Fire-and-forget: don't propagate errors to the chat response
    console.error('writeMemory failed:', err)
  }
}

/**
 * Write a knowledge edge linking two entities.
 * Edge types: 'references' | 'discusses' | 'answers' | 'similar_to'
 */
export async function writeKnowledgeEdge(
  sourceType: string,
  sourceId: string,
  targetType: string,
  targetId: string,
  edgeType: string,
  weight: number = 0.5,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  try {
    // Check for existing edge to avoid duplicates, update if exists
    const { rows: existing } = await pool.query(
      `SELECT id FROM knowledge_edges
       WHERE source_type = $1 AND source_id = $2
         AND target_type = $3 AND target_id = $4
         AND edge_type = $5
       LIMIT 1`,
      [sourceType, sourceId, targetType, targetId, edgeType]
    )

    if (existing.length > 0) {
      // Boost existing edge
      await pool.query(
        `UPDATE knowledge_edges SET weight = LEAST(weight + $1, 1.0), updated_at = NOW()
         WHERE id = $2`,
        [0.1, existing[0].id]
      )
    } else {
      await pool.query(
        `INSERT INTO knowledge_edges (source_type, source_id, target_type, target_id, edge_type, weight, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [sourceType, sourceId, targetType, targetId, edgeType, weight, JSON.stringify(metadata)]
      )
    }
  } catch (err) {
    console.error('writeKnowledgeEdge failed:', err)
  }
}

/**
 * Update the context_state on a message in an AI conversation.
 */
export async function updateContextState(
  conversationId: string,
  state: ContextState
): Promise<void> {
  try {
    // Update the most recent AI message
    await pool.query(
      `UPDATE ai_messages SET context_state = $1
       WHERE conversation_id = $2 AND role = 'assistant'
       ORDER BY created_at DESC LIMIT 1`,
      [JSON.stringify(state), conversationId]
    )
  } catch (err) {
    console.error('updateContextState failed:', err)
  }
}

/**
 * Update the context anchors on the conversation itself.
 */
export async function updateConversationContext(
  conversationId: string,
  contentId: string | null,
  contextType: string | null
): Promise<void> {
  try {
    await pool.query(
      `UPDATE ai_conversations SET context_content_id = $1, context_type = $2 WHERE id = $3`,
      [contentId, contextType, conversationId]
    )
  } catch (err) {
    console.error('updateConversationContext failed:', err)
  }
}

/**
 * Boost or decay a memory's importance based on user feedback.
 * "helpful" → +0.2, "not_helpful" → -0.1
 */
export async function boostMemory(
  memoryId: string,
  delta: number
): Promise<void> {
  try {
    await pool.query(
      `UPDATE user_memories
       SET importance = GREATEST(0, LEAST(1.0, importance + $1)),
           access_count = access_count + 1,
           last_accessed_at = NOW(),
           updated_at = NOW()
       WHERE id = $2`,
      [delta, memoryId]
    )
  } catch (err) {
    console.error('boostMemory failed:', err)
  }
}

function formatVector(embedding: number[]): string {
  return `[${embedding.join(',')}]`
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/ai/memoryWriter.ts
git commit -m "feat: add memoryWriter for fire-and-forget knowledge memory persistence"
```

---

### Task 7: contextBuilder — 上下文组装器

**Files:**
- Create: `server/src/services/ai/contextBuilder.ts`

- [ ] **Step 1: 实现 contextBuilder.ts**

```ts
// server/src/services/ai/contextBuilder.ts
// 替代 ragEngine.ts 中直接拼 prompt 的逻辑
// 组装流程（按优先级）：
// 1. System prompt
// 2. 文章结构（如有 contextContentId）
// 3. 会话上下文（memoryRetriever.getSessionContext）
// 4. 追问解析（FollowUpResolver）
// 5. 跨会话记忆（memoryRetriever.getCrossSessionMemories）
// 6. 知识关联（memoryRetriever.getKnowledgeEdges）
// 7. 向量检索相关 chunks
// 8. 对话历史（最近 10 轮）
// 9. 当前用户问题

import { getLLMProvider } from './llmProvider/factory.js'
import { getVectorStore } from './vectorStore/factory.js'
import {
  getSessionContext,
  getCrossSessionMemories,
  getKnowledgeEdges,
  type ContextState,
  type UserMemory,
  type KnowledgeEdge,
} from './memoryRetriever.js'
import { parseStructure, resolveChapterRef, getHeadingPath } from './structureParser.js'
import type { ChatMessage } from './llmProvider/interface.js'
import type { SearchResult } from './vectorStore/interface.js'

export interface BuildContextInput {
  question: string
  conversationId: string
  userId: string | null
  module?: string
  contextContentId?: string
  contextContent?: string
  contextTitle?: string
  history?: ChatMessage[]
}

export interface BuildContextOutput {
  messages: ChatMessage[]
  contextState: ContextState | null
  searchResults: SearchResult[]
  crossSessionMemories: string[]  // human-readable memory hints for display
  isFollowUp: boolean
  resolvedQuestion: string       // rewritten question if follow-up was resolved
}

const SYSTEM_PROMPT = `你是汇知网（HuiZhiWang）的AI学习助手，负责回答用户关于教育、学习、学科知识的问题。

请严格遵循以下规则：
1. 仅根据提供的参考资料回答问题，不要编造信息
2. 如果参考资料不足以回答问题，请诚实告知用户"该问题超出我的知识范围"或"暂未找到相关信息"
3. 回答时引用具体的参考资料，使用 [来源X] 的格式标注引用
4. 保持回答专业、准确、简洁，适合学生和学习者阅读
5. 用中文回答，使用友好的语气
6. 当用户询问文章结构或章节总结时，请按章节层级组织回答，每章节标注标题`

/**
 * Detect if the user's message is a follow-up question
 * and attempt to resolve the reference using session context.
 */
function resolveFollowUp(
  question: string,
  contextState: ContextState | null,
  articleChapters?: ReturnType<typeof parseStructure>
): { isFollowUp: boolean; resolvedQuestion: string } {
  const trimmed = question.trim()
  const isShort = trimmed.length < 15

  if (!isShort || !contextState) {
    return { isFollowUp: false, resolvedQuestion: trimmed }
  }

  // Pattern: "那第X章呢？"
  const chapterRefMatch = trimmed.match(/第\s*[0-9一二三四五六七八九十]+\s*章/)
  if (chapterRefMatch && articleChapters) {
    const resolved = resolveChapterRef(articleChapters, chapterRefMatch[0])
    if (resolved) {
      return {
        isFollowUp: true,
        resolvedQuestion: `请详细介绍《${contextState.contentTitle}》的${resolved.heading}的内容`,
      }
    }
  }

  // Pattern: "展开讲讲" → expand current chapter
  if (/展开|再说说|详细/.test(trimmed) && contextState.currentChapter) {
    return {
      isFollowUp: true,
      resolvedQuestion: `请详细展开讲解《${contextState.contentTitle}》中关于${contextState.chapterTitle || '当前章节'}的内容`,
    }
  }

  // Pattern: "它/这个是什么意思" → reference last concept
  if (/^(它|这|那|这个|那个)/.test(trimmed)) {
    return {
      isFollowUp: true,
      resolvedQuestion: `对于你刚才提到的内容，${trimmed.replace(/^(它|这|那|这个|那个)/, '你刚才提到的内容')}`,
    }
  }

  return { isFollowUp: false, resolvedQuestion: trimmed }
}

export async function buildContext(
  input: BuildContextInput
): Promise<BuildContextOutput> {
  const { question, conversationId, userId, module, contextContentId, contextContent, contextTitle, history = [] } = input
  const llm = getLLMProvider()
  const store = getVectorStore()

  // Step 1: Get session context (what are we currently discussing?)
  let contextState = await getSessionContext(conversationId)

  // Step 2: If article context provided, parse its structure
  let articleChapters: ReturnType<typeof parseStructure> | undefined
  if (contextContent) {
    articleChapters = parseStructure(contextContent)
  } else if (contextContentId) {
    // Fetch article text
    const { rows: [content] } = await (await import('../../db/pool.js')).pool.query(
      `SELECT title, body, extra FROM contents WHERE id = $1 AND status = 'published'`,
      [contextContentId]
    )
    if (content) {
      const extractedText = (content.extra?.extractedText as string) || ''
      const text = (content.body || '') + (extractedText ? '\n\n' + extractedText : '')
      articleChapters = parseStructure(text)
      if (!contextContent) {
        (input as any).contextContent = text
        ;(input as any).contextTitle = content.title
      }
      // Update context state to track this article
      contextState = {
        contentId: contextContentId,
        contentTitle: content.title,
        currentChapter: undefined,
        chapterTitle: undefined,
        discussedChapters: [],
        lastReferencedChapter: undefined,
      }
    }
  }

  // Step 3: Resolve follow-up questions
  const { isFollowUp, resolvedQuestion } = resolveFollowUp(question, contextState, articleChapters)

  // Step 4: Embed the (potentially rewritten) question
  const queryEmbedding = await llm.embed(resolvedQuestion)

  // Step 5: Vector search for relevant chunks
  const searchResults = await store.search(queryEmbedding, 5, module ? { module } : undefined)

  // Step 6: Cross-session memory search (only for logged-in users)
  let crossSessionMemories: UserMemory[] = []
  if (userId) {
    crossSessionMemories = await getCrossSessionMemories(userId, queryEmbedding, 3)
  }

  // Step 7: Knowledge edges (only if article context)
  let knowledgeEdges: KnowledgeEdge[] = []
  if (contextContentId) {
    knowledgeEdges = await getKnowledgeEdges(contextContentId)
  }

  // Step 8: Build the context prompt
  const contextParts: string[] = []

  // Article context first (primary source)
  if (contextContent) {
    contextParts.push(
      `[文章上下文] 标题: ${contextTitle || '当前文章'}\n内容: ${contextContent.slice(0, 8000)}`
    )
  }

  // Search results
  searchResults.forEach((r, i) => {
    const headingInfo = r.metadata.headingPath
      ? `\n所属章节: ${(r.metadata.headingPath as string[]).join(' > ')}`
      : ''
    contextParts.push(
      `[来源${i + 1}] 标题: ${r.metadata.title || '无标题'}${headingInfo}\n内容: ${r.content}`
    )
  })

  // Cross-session memory hints
  const memoryHints: string[] = []
  crossSessionMemories.forEach((m, i) => {
    contextParts.push(
      `[历史记忆${i + 1}] 你之前学过/问过: ${m.content}`
    )
    memoryHints.push(m.content)
  })

  // Knowledge edges
  if (knowledgeEdges.length > 0) {
    const edgeSummary = knowledgeEdges
      .slice(0, 3)
      .map(e => `相关内容 (${e.edgeType}): ${(e.metadata?.title as string) || e.targetId}`)
      .join('; ')
    contextParts.push(`[关联知识] ${edgeSummary}`)
  }

  const contextStr = contextParts.join('\n\n---\n\n')

  // Step 9: Build system prompt with context awareness
  let systemPrompt = SYSTEM_PROMPT
  if (contextState) {
    systemPrompt += `\n\n当前用户正在讨论: 《${contextState.contentTitle}》`
    if (contextState.currentChapter) {
      systemPrompt += `，聚焦于第${contextState.currentChapter}章`
    }
  }
  if (memoryHints.length > 0) {
    systemPrompt += `\n用户有相关历史记忆，可据此调整回答风格。`
  }

  // Step 10: Assemble final messages
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...(history.slice(-10)),
    {
      role: 'user',
      content: contextStr
        ? `参考资料:\n${contextStr}\n\n用户问题: ${resolvedQuestion}\n\n请基于参考资料回答，并标注引用来源。如果用户是在追问，请基于对话历史理解上下文。`
        : `用户问题: ${resolvedQuestion}\n\n注意: 未找到相关参考资料，请告知用户。`,
    },
  ]

  return {
    messages,
    contextState,
    searchResults,
    crossSessionMemories: memoryHints,
    isFollowUp,
    resolvedQuestion,
  }
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/ai/contextBuilder.ts
git commit -m "feat: add contextBuilder that orchestrates session context, follow-up resolution, cross-session memory, and knowledge edges"
```

---

### Task 8: 修改 ragEngine — 委托给 contextBuilder

**Files:**
- Modify: `server/src/services/ai/ragEngine.ts`

- [ ] **Step 1: 重构 ragEngine.ts**

Old file to replace: current `ragEngine.ts` (lines 1-89)
New content:

```ts
// RAG Engine — orchestrates the full Retrieval-Augmented Generation pipeline
// Flow: contextBuilder (session + memory + follow-up + search) → LLM → citations + confidence
import { getLLMProvider } from './llmProvider/factory.js'
import { buildCitations, calculateConfidence } from './citationManager.js'
import { buildContext, type BuildContextInput, type BuildContextOutput } from './contextBuilder.js'
import type { Citation } from './citationManager.js'

export interface RAGInput {
  question: string
  module?: 'knowledge' | 'community' | 'collaboration' | 'news'
  history?: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>
  contextContent?: string
  contextTitle?: string
  /** Added for contextBuilder */
  conversationId?: string
  userId?: string | null
  contextContentId?: string
}

export interface RAGOutput {
  answer: string
  citations: Citation[]
  confidence: number
  contextState: import('./memoryRetriever.js').ContextState | null
  structuredSummary?: StructuredSummary
  suggestedFollowUps: string[]
  relatedMemories: string[]
}

interface StructuredSummary {
  title: string
  chapters: Array<{ heading: string; level: number; summary: string }>
}

export async function runRAG(input: RAGInput): Promise<RAGOutput> {
  const { question, module, history = [], conversationId, userId, contextContentId } = input
  const llm = getLLMProvider()

  // Step 1: Build full context via contextBuilder
  const ctx: BuildContextOutput = await buildContext({
    question,
    conversationId: conversationId || 'temp',
    userId: userId || null,
    module,
    contextContentId,
    contextContent: input.contextContent,
    contextTitle: input.contextTitle,
    history: history.map(h => ({ role: h.role, content: h.content })),
  })

  // Step 2: Build citations from search results
  const citations = buildCitations(ctx.searchResults)

  // Step 3: Call LLM
  const response = await llm.chat(ctx.messages, { temperature: 0.3, maxTokens: 1024 })

  // Step 4: Calculate confidence
  const confidence = calculateConfidence(ctx.searchResults, response.content)

  // Step 5: Generate structured summary if it looks like a summary request
  let structuredSummary: StructuredSummary | undefined
  if (/总结|摘要|概括|大纲/.test(question) && ctx.contextState) {
    structuredSummary = await tryGenerateStructuredSummary(
      response.content,
      ctx.contextState.contentTitle
    )
  }

  // Step 6: Generate follow-up suggestions
  const suggestedFollowUps: string[] = []
  if (ctx.contextState) {
    const chapters = ctx.contextState.discussedChapters || []
    const totalChapters = ctx.searchResults.length > 0
      ? (ctx.searchResults[0].metadata.headingPath as any)?.length || 0
      : 0
    if (chapters.length > 0) {
      suggestedFollowUps.push('展开当前章节')
    }
    if (ctx.contextState.currentChapter && chapters.indexOf(ctx.contextState.currentChapter) === -1) {
      suggestedFollowUps.push(
        `第${ctx.contextState.currentChapter + 1}章讲了什么？`
      )
    }
    if (suggestedFollowUps.length < 2) {
      suggestedFollowUps.push('举个例子说明')
    }
    if (suggestedFollowUps.length < 3) {
      suggestedFollowUps.push('还有什么相关的知识？')
    }
  } else {
    suggestedFollowUps.push('举个例子说明', '跟我之前学过的有什么关系？')
  }

  return {
    answer: response.content,
    citations,
    confidence,
    contextState: ctx.contextState,
    structuredSummary,
    suggestedFollowUps: suggestedFollowUps.slice(0, 3),
    relatedMemories: ctx.crossSessionMemories,
  }
}

/** Try to parse the AI answer into chapter-level structured summary */
async function tryGenerateStructuredSummary(
  answer: string,
  title: string
): Promise<StructuredSummary | undefined> {
  // Simple heuristic: if the answer contains multiple chapter-like headings, parse them
  const headingRegex = /(?:第[一二三四五六七八九十\d]+章[：:]\s*.+?|##\s*.+?)(?=\n|$)/g
  const headings = answer.match(headingRegex)
  if (!headings || headings.length < 2) return undefined

  const chapters = answer
    .split(/(?=第[一二三四五六七八九十\d]+章[：:])/)
    .filter(s => s.trim())
    .map(s => {
      const headingMatch = s.match(/^(.+?)[\n\r]/)
      return {
        heading: headingMatch ? headingMatch[1].trim() : s.slice(0, 40),
        level: 2,
        summary: s.replace(/^.+?[\n\r]+/, '').slice(0, 200).trim(),
      }
    })

  if (chapters.length < 2) return undefined

  return { title, chapters }
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/ai/ragEngine.ts
git commit -m "feat: refactor ragEngine to delegate context assembly to contextBuilder, return enhanced response fields"
```

---

### Task 9: 修改 ai routes — contextBuilder 集成 + 响应新字段

**Files:**
- Modify: `server/src/routes/ai.ts`

- [ ] **Step 1: 修改 POST /api/ai/chat handler**

In `server/src/routes/ai.ts`, replace the `/chat` route handler with:

```ts
// POST /api/ai/chat — Send a message and get AI response with RAG (now with memory)
aiRouter.post('/chat', optionalAuth, async (req, res) => {
  try {
    const { conversationId, message, module, contextContentId } = req.body
    if (!message?.trim()) {
      res.status(400).json({ error: '消息不能为空' })
      return
    }

    const userId = req.user?.userId || null
    let convId = conversationId

    // Create conversation if needed (first message)
    if (!convId) {
      const { rows: [conv] } = await pool.query(
        'INSERT INTO ai_conversations (user_id, title) VALUES ($1, $2) RETURNING id',
        [userId, message.slice(0, 50)]
      )
      convId = conv.id
    }

    // Fetch recent conversation history for multi-turn context
    const { rows: historyRows } = await pool.query(
      `SELECT role, content FROM ai_messages
       WHERE conversation_id = $1
       ORDER BY created_at DESC LIMIT 10`,
      [convId]
    )
    const history = historyRows.reverse().map(r => ({ role: r.role as 'user' | 'assistant', content: r.content }))

    // Save user message
    await pool.query(
      `INSERT INTO ai_messages (conversation_id, role, content)
       VALUES ($1, 'user', $2)`,
      [convId, message]
    )

    // Update conversation title on first exchange
    if (history.length === 0) {
      await pool.query(
        'UPDATE ai_conversations SET title = $1 WHERE id = $2',
        [message.slice(0, 50), convId]
      )
    }

    // Fetch article content if contextContentId provided (for article-embedded AI Q&A)
    let contextContent: string | undefined
    let contextTitle: string | undefined
    if (contextContentId) {
      try {
        const { rows: [content] } = await pool.query(
          `SELECT title, body, extra FROM contents WHERE id = $1 AND status = 'published'`,
          [contextContentId]
        )
        if (content) {
          const extractedText = (content.extra?.extractedText as string) || ''
          contextContent = (content.body || '') + (extractedText ? '\n\n' + extractedText : '')
          contextTitle = content.title
        }
      } catch (err) {
        console.warn('Failed to fetch context content:', err)
      }
    }

    // Run enhanced RAG pipeline (now with contextBuilder internally)
    const result = await runRAG({
      question: message,
      module: module || undefined,
      history,
      contextContent,
      contextTitle,
      conversationId: convId,
      userId,
      contextContentId,
    })

    // Save assistant message (with context_state)
    await pool.query(
      `INSERT INTO ai_messages (conversation_id, role, content, citations, confidence, context_state)
       VALUES ($1, 'assistant', $2, $3, $4, $5)`,
      [convId, result.answer, JSON.stringify(result.citations), result.confidence,
       result.contextState ? JSON.stringify(result.contextState) : null]
    )

    // Update conversation timestamp
    await pool.query(
      'UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1',
      [convId]
    )

    // --- Fire-and-forget memory writes (don't block response) ---
    const { writeMemory, writeKnowledgeEdge, updateContextState, updateConversationContext } =
      await import('../services/ai/memoryWriter.js')

    if (userId && contextContentId) {
      writeMemory(userId, message, result.answer, result.contextState, contextContentId, 'content').catch(() => {})
      writeKnowledgeEdge('content', contextContentId, 'user', userId, 'discusses', 0.5, { title: contextTitle }).catch(() => {})
      updateConversationContext(convId, contextContentId, 'article').catch(() => {})
    } else if (userId) {
      writeMemory(userId, message, result.answer, result.contextState).catch(() => {})
    }
    if (result.contextState) {
      updateContextState(convId, result.contextState).catch(() => {})
    }
    // --- End fire-and-forget ---

    res.json({
      conversationId: convId,
      answer: result.answer,
      citations: result.citations,
      confidence: result.confidence,
      contextState: result.contextState,
      structuredSummary: result.structuredSummary,
      suggestedFollowUps: result.suggestedFollowUps,
      relatedMemories: result.relatedMemories,
    })
  } catch (err) {
    console.error('POST /api/ai/chat error:', err)
    res.status(500).json({ error: 'AI 回答失败，请稍后重试' })
  }
})
```

- [ ] **Step 2: 修改 feedback 路由 — 关联记忆权重调整**

Replace the `POST /api/ai/feedback` handler with:

```ts
// POST /api/ai/feedback — Submit feedback, now also boosts memory weight
aiRouter.post('/feedback', authenticate, async (req, res) => {
  try {
    const { messageId, feedback } = req.body
    if (!messageId || !['helpful', 'not_helpful'].includes(feedback)) {
      res.status(400).json({ error: '参数无效' })
      return
    }

    const { rowCount } = await pool.query(
      "UPDATE ai_messages SET feedback = $1 WHERE id = $2 AND role = 'assistant'",
      [feedback, messageId]
    )
    if (rowCount === 0) {
      res.status(404).json({ error: '消息不存在或不是AI回复' })
      return
    }

    // Fire-and-forget: boost related memory
    const { boostMemory } = await import('../services/ai/memoryWriter.js')

    // Find user memory related to this message's context
    pool.query(
      `SELECT um.id FROM user_memories um
       JOIN ai_messages am ON am.context_state->>'contentId' = um.source_id::text
       WHERE am.id = $1 AND um.user_id = $2
       LIMIT 1`,
      [messageId, req.user!.userId]
    ).then(({ rows }) => {
      if (rows.length > 0) {
        const delta = feedback === 'helpful' ? 0.2 : -0.1
        boostMemory(rows[0].id, delta).catch(() => {})
      }
    }).catch(() => {})

    res.json({ ok: true })
  } catch (err) {
    console.error('POST /api/ai/feedback error:', err)
    res.status(500).json({ error: '提交反馈失败' })
  }
})
```

- [ ] **Step 3: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 4: Commit**

```bash
git add server/src/routes/ai.ts
git commit -m "feat: integrate contextBuilder into chat route, fire-and-forget memory writes, enhanced response with contextState/structuredSummary/suggestedFollowUps/relatedMemories"
```

---

### Task 10: 修改 chunker — 支持 headingPath 元数据

**Files:**
- Modify: `server/src/services/ai/chunker.ts`

- [ ] **Step 1: 增强 chunkDocument 函数**

Add a new exported function `chunkDocumentWithStructure` alongside the existing `chunkDocument`. The original `chunkDocument` stays unchanged for backward compatibility.

Add to the end of `server/src/services/ai/chunker.ts`:

```ts
// Enhanced chunking that annotates each chunk with its heading path
// Uses structureParser to compute which chapter headings contain each chunk
import { parseStructure, getHeadingPath } from './structureParser.js'

export interface AnnotatedChunk extends Chunk {
  headingPath: string[]
  headingLevel: number
}

export interface ChunkStructureResult {
  chunks: AnnotatedChunk[]
  chapterCount: number
}

/**
 * Chunk a document with heading path annotations.
 * Each chunk records which chapter/section headings contain it.
 * The headingPath is embedded in the chunk metadata for vector search.
 */
export function chunkDocumentWithStructure(text: string): ChunkStructureResult {
  const baseChunks = chunkDocument(text)
  if (baseChunks.length === 0) return { chunks: [], chapterCount: 0 }

  const chapters = parseStructure(text)
  const chapterCount = chapters.filter(c => c.level === 2).length

  const annotated: AnnotatedChunk[] = baseChunks.map(c => {
    // Find the position of this chunk's content in the original text
    const offset = text.indexOf(c.content)
    const headingPath = offset >= 0 ? getHeadingPath(chapters, offset) : []
    const headingLevel = headingPath.length || 0

    return {
      ...c,
      headingPath,
      headingLevel,
    }
  })

  return { chunks: annotated, chapterCount }
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/ai/chunker.ts
git commit -m "feat: add chunkDocumentWithStructure for heading path annotation on knowledge chunks"
```

---

### Task 11: 修改 indexer — 索引时解析结构

**Files:**
- Modify: `server/src/services/knowledgeSync/indexer.ts`

- [ ] **Step 1: 增强 indexContent 函数**

In `server/src/services/knowledgeSync/indexer.ts`, replace the import and chunking logic:

Change the import from:
```ts
import { chunkDocument } from '../ai/chunker.js'
```
to:
```ts
import { chunkDocument, chunkDocumentWithStructure } from '../ai/chunker.js'
```

Replace the chunking + metadata block (lines 29-52):

```ts
  // Chunk the document with structure annotation
  const { chunks: annotatedChunks, chapterCount } = chunkDocumentWithStructure(text)
  if (annotatedChunks.length === 0) return

  // Build metadata (attached to every chunk), now with heading info
  const baseMetadata: Record<string, unknown> = {
    module: content.contentType,
    contentId: content.id,
    title: content.title,
    publishedAt: content.publishedAt,
  }

  // Batch embed all chunks
  const texts = annotatedChunks.map(c => c.content)
  const embeddings = await llm.embedBatch(texts)

  // Build document objects with per-chunk heading metadata
  const documents: Document[] = annotatedChunks.map((c, i) => ({
    contentId: content.id,
    chunkIndex: c.index,
    content: c.content,
    embedding: embeddings[i],
    metadata: {
      ...baseMetadata,
      headingPath: c.headingPath,
      headingLevel: c.headingLevel,
    },
  }))
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/knowledgeSync/indexer.ts
git commit -m "feat: index chunks with headingPath and headingLevel metadata for chapter-aware RAG"
```

---

### Task 12: 前端 — 新增类型定义

**Files:**
- Modify: `src/types/content.ts`

- [ ] **Step 1: 添加新类型**

Add to the AI Q&A section of `src/types/content.ts` (after the `AI_MODULE_OPTIONS` constant, before `// ========== Column ==========`):

```ts
// ========== AI Memory System ==========
export interface ContextState {
  contentId: string
  contentTitle: string
  currentChapter?: number
  chapterTitle?: string
  discussedChapters: number[]
  lastReferencedChapter?: number
}

export interface StructuredSummary {
  title: string
  chapters: Array<{ heading: string; level: number; summary: string }>
}

export interface UserMemory {
  id: string
  content: string
  sourceType: string
  memoryType: 'topic' | 'fact' | 'preference' | 'question'
  importance: number
  similarity: number
  createdAt: string
}

export interface KnowledgeEdge {
  id: string
  sourceType: string
  targetType: string
  edgeType: 'references' | 'discusses' | 'answers' | 'similar_to'
  weight: number
  metadata: Record<string, unknown>
}

export interface ChatResponse {
  conversationId: string
  answer: string
  citations: Citation[]
  confidence: number
  contextState?: ContextState | null
  structuredSummary?: StructuredSummary
  suggestedFollowUps?: string[]
  relatedMemories?: string[]
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add src/types/content.ts
git commit -m "feat: add ContextState, StructuredSummary, UserMemory, KnowledgeEdge, ChatResponse types for AI memory system"
```

---

### Task 13: 前端 — 增强 aiStore

**Files:**
- Modify: `src/store/aiStore.ts`

- [ ] **Step 1: 添加 contextState + suggestedFollowUps 状态**

Replace `src/store/aiStore.ts` with:

```ts
// AI Q&A Zustand store — conversation state, messages, streaming, module selection, context state
import { create } from 'zustand'
import type { AiConversation, AiMessage, AiModule, ContextState } from '@/types'

interface AiState {
  // Conversation list
  conversations: AiConversation[]
  conversationsLoading: boolean

  // Active conversation
  activeConversationId: string | null
  messages: AiMessage[]
  messagesLoading: boolean

  // Streaming state
  isStreaming: boolean

  // Module filter
  selectedModule: AiModule | null

  // New: Context state for follow-up questions
  contextState: ContextState | null

  // New: AI-suggested follow-up questions (rendered as quick buttons)
  suggestedFollowUps: string[]
  relatedMemories: string[]

  // Actions
  setConversations: (convs: AiConversation[]) => void
  setConversationsLoading: (loading: boolean) => void
  setActiveConversationId: (id: string | null) => void
  setMessages: (msgs: AiMessage[]) => void
  setMessagesLoading: (loading: boolean) => void
  addMessage: (msg: AiMessage) => void
  setIsStreaming: (v: boolean) => void
  setSelectedModule: (m: AiModule | null) => void
  setContextState: (s: ContextState | null) => void
  setSuggestedFollowUps: (ups: string[]) => void
  setRelatedMemories: (mems: string[]) => void

  // Helpers
  resetChat: () => void
}

export const useAiStore = create<AiState>((set) => ({
  conversations: [],
  conversationsLoading: false,
  activeConversationId: null,
  messages: [],
  messagesLoading: false,
  isStreaming: false,
  selectedModule: null,
  contextState: null,
  suggestedFollowUps: [],
  relatedMemories: [],

  setConversations: (conversations) => set({ conversations }),
  setConversationsLoading: (conversationsLoading) => set({ conversationsLoading }),
  setActiveConversationId: (activeConversationId) => set({ activeConversationId }),
  setMessages: (messages) => set({ messages }),
  setMessagesLoading: (messagesLoading) => set({ messagesLoading }),
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  setIsStreaming: (isStreaming) => set({ isStreaming }),
  setSelectedModule: (selectedModule) => set({ selectedModule }),
  setContextState: (contextState) => set({ contextState }),
  setSuggestedFollowUps: (suggestedFollowUps) => set({ suggestedFollowUps }),
  setRelatedMemories: (relatedMemories) => set({ relatedMemories }),
  resetChat: () => set({
    activeConversationId: null,
    messages: [],
    isStreaming: false,
    contextState: null,
    suggestedFollowUps: [],
    relatedMemories: [],
  }),
}))
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add src/store/aiStore.ts
git commit -m "feat: add contextState, suggestedFollowUps, and relatedMemories to aiStore"
```

---

### Task 14: 前端 — 新增 AIContextIndicator 组件

**Files:**
- Create: `src/components/ai/AIContextIndicator.tsx`

- [ ] **Step 1: 创建组件**

```tsx
// AIContextIndicator — shows what article/chapter is being discussed in the AI chat
import { X, BookOpen } from 'lucide-react'
import { useAiStore } from '@/store/aiStore'

export function AIContextIndicator() {
  const contextState = useAiStore(s => s.contextState)
  const setContextState = useAiStore(s => s.setContextState)

  if (!contextState) return null

  const label = contextState.currentChapter
    ? `${contextState.contentTitle} · 第${contextState.currentChapter}章 ${contextState.chapterTitle || ''}`
    : contextState.contentTitle

  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 mx-3 mt-2 bg-primary/5 border border-primary/15 rounded-lg text-xs text-primary/80">
      <BookOpen className="w-3.5 h-3.5 shrink-0" />
      <span className="truncate flex-1">
        正在讨论：{label}
      </span>
      <button
        onClick={() => setContextState(null)}
        className="p-0.5 rounded hover:bg-primary/10 transition-colors shrink-0"
        title="清除上下文"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  )
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add src/components/ai/AIContextIndicator.tsx
git commit -m "feat: add AIContextIndicator showing current article/chapter being discussed"
```

---

### Task 15: 前端 — 修改 AIAnswerCard（结构化摘要 + 头像替换）

**Files:**
- Modify: `src/components/ai/AIAnswerCard.tsx`

- [ ] **Step 1: 增强 AIAnswerCard**

Replace `src/components/ai/AIAnswerCard.tsx` with the enhanced version:

```tsx
// AIAnswerCard — displays an AI answer with citations, confidence badge, feedback buttons
// Enhanced: structured summary rendering, avatar replaced with base-portrait.png
import { useState } from 'react'
import { ThumbsUp, ThumbsDown, ExternalLink, ChevronDown, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Citation, StructuredSummary } from '@/types'

interface AIAnswerCardProps {
  content: string
  citations: Citation[]
  confidence: number | null
  messageId?: string
  feedback?: 'helpful' | 'not_helpful' | null
  onFeedback?: (messageId: string, feedback: 'helpful' | 'not_helpful') => void
  isLoading?: boolean
  structuredSummary?: StructuredSummary
}

function ConfidenceBadge({ value }: { value: number | null }) {
  if (value === null) return null
  const color = value >= 0.7
    ? 'bg-chart-3/15 text-chart-3 border-chart-3/20'
    : value >= 0.4
      ? 'bg-chart-4/15 text-chart-4 border-chart-4/20'
      : 'bg-chart-1/15 text-chart-1 border-chart-1/20'
  return (
    <span className={cn('text-[11px] px-1.5 py-0.5 rounded border', color)}>
      {Math.round(value * 100)}% 置信度
    </span>
  )
}

function StructuredSummaryView({ summary }: { summary: StructuredSummary }) {
  const [expandedChapters, setExpandedChapters] = useState<Set<number>>(new Set())

  const toggleChapter = (i: number) => {
    setExpandedChapters(prev => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }

  if (!summary.chapters?.length) return null

  return (
    <div className="mt-3 border border-border/50 rounded-lg overflow-hidden">
      <div className="px-3 py-2 bg-muted/30 border-b border-border/30 flex items-center gap-2">
        <span className="text-sm font-medium">📖 {summary.title} — 内容摘要</span>
      </div>
      <div className="divide-y divide-border/20">
        {summary.chapters.map((ch, i) => {
          const isExpanded = expandedChapters.has(i)
          return (
            <div key={i}>
              <button
                onClick={() => toggleChapter(i)}
                className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/20 transition-colors"
              >
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                )}
                <span className={cn(isExpanded && 'font-medium text-primary')}>
                  {ch.heading}
                </span>
              </button>
              {isExpanded && (
                <div className="px-8 pb-3 text-sm text-muted-foreground/80 leading-relaxed">
                  {ch.summary}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function AIAnswerCard({ content, citations, confidence, messageId, feedback, onFeedback, isLoading, structuredSummary }: AIAnswerCardProps) {
  const [feedbackState, setFeedbackState] = useState(feedback || null)

  const handleFeedback = (type: 'helpful' | 'not_helpful') => {
    if (!messageId) return
    const newValue = feedbackState === type ? null : type
    setFeedbackState(newValue)
    if (newValue) onFeedback?.(messageId, newValue)
  }

  if (isLoading) {
    return (
      <div className="flex items-start gap-3 py-3">
        <div className="w-7 h-7 rounded-full overflow-hidden shrink-0">
          <img
            src="/images/characters/base-portrait.png"
            alt="AI助手"
            className="w-full h-full object-cover animate-pulse"
          />
        </div>
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-muted rounded animate-pulse w-3/4" />
          <div className="h-3 bg-muted rounded animate-pulse w-1/2" />
          <div className="h-3 bg-muted rounded animate-pulse w-2/3" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3 py-3 group">
      <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 mt-0.5">
        <img
          src="/images/characters/base-portrait.png"
          alt="AI助手"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="flex-1 min-w-0">
        {/* Answer content */}
        <div className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
          {content}
        </div>

        {/* Structured summary (when available) */}
        {structuredSummary && (
          <StructuredSummaryView summary={structuredSummary} />
        )}

        {/* Confidence + Feedback row */}
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <ConfidenceBadge value={confidence} />
          {messageId && (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => handleFeedback('helpful')}
                className={cn(
                  'p-1 rounded hover:bg-muted transition-colors',
                  feedbackState === 'helpful' && 'text-chart-3'
                )}
                title="有帮助"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleFeedback('not_helpful')}
                className={cn(
                  'p-1 rounded hover:bg-muted transition-colors',
                  feedbackState === 'not_helpful' && 'text-chart-1'
                )}
                title="无帮助"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Citations */}
        {citations.length > 0 && (
          <div className="mt-3 pt-3 border-t border-border/50">
            <p className="text-xs font-medium text-muted-foreground/65 mb-1.5">参考来源</p>
            <div className="flex flex-wrap gap-1.5">
              {citations.map((c, i) => (
                <a
                  key={c.contentId}
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-muted/50 hover:bg-muted text-muted-foreground/75 hover:text-foreground transition-colors border border-border/40"
                  title={c.excerpt}
                >
                  <span className="font-medium text-primary/70">[{i + 1}]</span>
                  <span className="truncate max-w-[120px]">{c.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0 opacity-50" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
```

Key changes:
1. `Bot` icon from lucide-react removed, replaced with `<img>` using `public/images/characters/base-portrait.png`
2. Added `structuredSummary` prop and `StructuredSummaryView` sub-component with expandable chapter cards
3. `ChevronDown`, `ChevronRight` icons added for expand/collapse

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add src/components/ai/AIAnswerCard.tsx
git commit -m "feat: add structured summary rendering and desktop pet avatar placeholder to AIAnswerCard"
```

---

### Task 16: 前端 — 修改 AIChatPanel（ContextIndicator + FollowUp 按钮）

**Files:**
- Modify: `src/components/ai/AIChatPanel.tsx`
- Import new: `AIContextIndicator`, `ChatResponse` type

- [ ] **Step 1: 增强 AIChatPanel**

Replace `src/components/ai/AIChatPanel.tsx`:

```tsx
// AIChatPanel — main chat area with message list, context indicator, follow-up suggestions
import { useEffect, useRef } from 'react'
import { MessageCircle } from 'lucide-react'
import { AIAnswerCard } from './AIAnswerCard'
import { AIContextIndicator } from './AIContextIndicator'
import { AIChatInput, type ChatSendData } from './AIChatInput'
import { useAiStore } from '@/store/aiStore'
import { useAuthStore } from '@/store/authStore'
import type { AiModule, AiMessage, ChatResponse } from '@/types'
import { AI_MODULE_LABELS } from '@/types'

interface AIChatPanelProps {
  module?: AiModule | null
  compact?: boolean
}

export function AIChatPanel({ module, compact }: AIChatPanelProps) {
  const {
    activeConversationId,
    messages,
    messagesLoading,
    isStreaming,
    selectedModule,
    contextState,
    suggestedFollowUps,
    relatedMemories,
    setActiveConversationId,
    setMessages,
    setMessagesLoading,
    addMessage,
    setIsStreaming,
    setSelectedModule,
    setContextState,
    setSuggestedFollowUps,
    setRelatedMemories,
  } = useAiStore()

  const scrollRef = useRef<HTMLDivElement>(null)
  const effectiveModule = module ?? selectedModule

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = async (data: ChatSendData) => {
    const { message, imageBase64, imageMimeType } = data
    setIsStreaming(true)

    // If image is attached, analyze it first via Vision API
    let visionText = ''
    let displayContent = message
    if (imageBase64) {
      displayContent = message || '请分析这张图片'
      try {
        const visRes = await fetch('/api/ai/vision', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64, mimeType: imageMimeType, prompt: message || undefined }),
        })
        if (visRes.ok) {
          const visData = await visRes.json()
          visionText = visData.text
        }
      } catch (err) {
        console.error('Vision analysis failed:', err)
      }
    }

    // Optimistically add user message (with image indicator if applicable)
    const tempUserMsg: AiMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: imageBase64 ? `🖼️ ${displayContent}` : displayContent,
      citations: [],
      confidence: null,
      feedback: null,
      createdAt: new Date().toISOString(),
    }
    addMessage(tempUserMsg)
    setSuggestedFollowUps([])

    try {
      const chatBody: Record<string, unknown> = {
        conversationId: activeConversationId,
        message: visionText
          ? `${message}\n\n[图片分析结果]\n${visionText}`
          : message,
        module: effectiveModule,
      }

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chatBody),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '请求失败' }))
        throw new Error(err.error)
      }

      const data: ChatResponse = await res.json()

      // Set conversation ID on first message
      if (!activeConversationId) {
        setActiveConversationId(data.conversationId)
      }

      // Update context state for follow-up resolution
      if (data.contextState) {
        setContextState(data.contextState)
      }

      // Update follow-up suggestions
      if (data.suggestedFollowUps?.length) {
        setSuggestedFollowUps(data.suggestedFollowUps)
      }

      // Update related memories
      if (data.relatedMemories?.length) {
        setRelatedMemories(data.relatedMemories)
      }

      // Add AI response
      addMessage({
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        citations: data.citations || [],
        confidence: data.confidence,
        feedback: null,
        createdAt: new Date().toISOString(),
      })
    } catch (err) {
      console.error('Chat error:', err)
      addMessage({
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: '抱歉，回答失败，请稍后重试。',
        citations: [],
        confidence: 0,
        feedback: null,
        createdAt: new Date().toISOString(),
      })
    } finally {
      setIsStreaming(false)
    }
  }

  const handleFeedback = async (messageId: string, feedback: 'helpful' | 'not_helpful') => {
    try {
      await fetch('/api/ai/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId, feedback }),
      })
    } catch (err) {
      console.error('Feedback error:', err)
    }
  }

  const handleFollowUpClick = (followUp: string) => {
    handleSend({ message: followUp })
  }

  const handleModuleChange = (m: AiModule | null) => {
    setSelectedModule(m)
  }

  const welcomeContent = (
    <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
        <MessageCircle className="w-7 h-7 text-primary" />
      </div>
      <h3 className="text-lg font-heading font-medium mb-2">
        {effectiveModule ? `${AI_MODULE_LABELS[effectiveModule]}模块` : '汇知网 AI 助手'}
      </h3>
      <p className="text-sm text-muted-foreground/75 max-w-md">
        我是汇知网的AI学习助手，可以基于站内知识库回答你的问题。
        {!effectiveModule && '选择上方模块可限定知识范围。'}
      </p>
    </div>
  )

  return (
    <div className={`flex flex-col h-full ${compact ? 'max-h-[60vh]' : ''}`}>
      {/* Context indicator */}
      <AIContextIndicator />

      {/* Related memories hint */}
      {relatedMemories.length > 0 && (
        <div className="px-3 pt-1">
          <div className="text-[11px] text-muted-foreground/60 px-1">
            💡 {relatedMemories[0]}
          </div>
        </div>
      )}

      {/* Messages area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
        {messages.length === 0 ? (
          welcomeContent
        ) : (
          messages.map((msg) => (
            msg.role === 'user' ? (
              <div key={msg.id} className="flex items-start gap-3 py-3 justify-end">
                <div className="bg-primary/10 text-primary text-sm rounded-2xl rounded-br-md px-4 py-2 max-w-[80%]">
                  {msg.content}
                </div>
              </div>
            ) : (
              <AIAnswerCard
                key={msg.id}
                content={msg.content}
                citations={msg.citations}
                confidence={msg.confidence}
                messageId={msg.id}
                feedback={msg.feedback}
                onFeedback={handleFeedback}
              />
            )
          ))
        )}
        {isStreaming && messages[messages.length - 1]?.role === 'user' && (
          <AIAnswerCard
            content=""
            citations={[]}
            confidence={null}
            isLoading
          />
        )}

        {/* Follow-up suggestion buttons */}
        {suggestedFollowUps.length > 0 && !isStreaming && (
          <div className="flex flex-wrap gap-1.5 pt-2 pb-1">
            {suggestedFollowUps.map((s, i) => (
              <button
                key={i}
                onClick={() => handleFollowUpClick(s)}
                className="text-xs px-2.5 py-1 rounded-full bg-primary/5 hover:bg-primary/10 text-primary/70 hover:text-primary border border-primary/10 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Input */}
      <AIChatInput
        onSend={handleSend}
        loading={isStreaming}
        module={effectiveModule}
        onModuleChange={handleModuleChange}
      />
    </div>
  )
}
```

- [ ] **Step 2: 验证编译**

Run: `npx tsc --noEmit`
Expected: 无编译错误

- [ ] **Step 3: Commit**

```bash
git add src/components/ai/AIChatPanel.tsx
git commit -m "feat: integrate AIContextIndicator, follow-up suggestion buttons, and related memories into chat panel"
```

---

### Task 17: 端到端验证

**Files:** None (verification only)

- [ ] **Step 1: 启动服务验证编译和运行时**

```bash
npm run dev:full
```

- [ ] **Step 2: 测试基础聊天功能**

```bash
curl -X POST http://localhost:3001/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "什么是导数？"}'
```
Expected: 返回包含 `conversationId`, `answer`, `citations`, `confidence`, `contextState`, `suggestedFollowUps`, `relatedMemories` 的 JSON 响应

- [ ] **Step 3: 测试追问解析**

```bash
curl -X POST http://localhost:3001/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"conversationId": "<上一步返回的id>", "message": "展开讲讲", "module": "knowledge"}'
```
Expected: 返回的 `contextState` 应包含之前的上下文

- [ ] **Step 4: 验证数据库写入**

Run: `npx tsx -e "import { pool } from './server/src/db/pool.js'; Promise.all([pool.query('SELECT count(*) FROM user_memories'), pool.query('SELECT count(*) FROM knowledge_edges')]).then(([m, e]) => { console.log('memories:', m.rows[0].count, 'edges:', e.rows[0].count); pool.end() })"`
Expected: user_memories 和 knowledge_edges 表均有新增数据

- [ ] **Step 5: 运行全部测试**

Run: `npx vitest run`
Expected: 所有现有测试 + 新增测试均通过

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: complete knowledge depth enhancement - structured summaries, follow-up chains, three-tier memory system"
```
```

---

## 自检结果

**1. Spec 覆盖:**
| Spec 需求 | 对应 Task |
|-----------|----------|
| user_memories 表 | Task 1 |
| knowledge_edges 表 | Task 2 |
| ai_messages/ai_conversations ALTER | Task 3 |
| structureParser | Task 4 |
| memoryRetriever (3 methods) | Task 5 |
| memoryWriter (fire-and-forget) | Task 6 |
| contextBuilder (prompt 组装) | Task 7 |
| ragEngine 委托给 contextBuilder | Task 8 |
| ai routes 增强（响应新字段） | Task 9 |
| chunker headingPath | Task 10 |
| indexer 结构解析 | Task 11 |
| 前端类型定义 | Task 12 |
| aiStore 新字段 | Task 13 |
| AIContextIndicator 组件 | Task 14 |
| AIAnswerCard 结构化摘要+头像 | Task 15 |
| AIChatPanel 集成 | Task 16 |
| 端到端验证 | Task 17 |

**2. 占位符检查:** 无 TBD/TODO，所有步骤均有具体代码。

**3. 类型一致性:** 
- `ContextState` 在 Task 5（memoryRetriever）定义，Task 12（前端 types）对齐，Task 13（aiStore）使用
- `StructuredSummary` 在 Task 8（ragEngine）生成，Task 12（types）定义，Task 15（AIAnswerCard）渲染
- `ChatResponse` 在 Task 12（types）定义，Task 16（AIChatPanel）使用
- 所有 SQL 迁移文件编号连续（026-028），与已有文件无冲突

**4. 依赖顺序:** Task 1-3（DB）→ Task 4-7（Service）→ Task 8-11（Backend integration）→ Task 12-16（Frontend）→ Task 17（Verification）
