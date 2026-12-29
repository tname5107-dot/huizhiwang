# 知识库深度增强 + AI 记忆系统 — 设计文档

> 状态: ✅ 已确认 | 日期: 2026-06-15 | 关联: [[joyful-petting-gizmo]]

## 1. 目标

为汇知网 AI 问答系统增加深度知识理解与完整记忆能力：

1. **结构化摘要** — AI 按章节层级输出内容摘要，而非平铺文字
2. **追问链** — 用户说"那第二章呢？"，AI 能理解指代并定位到具体章节
3. **章节定位** — AI 知道每段知识在原文中的位置（第几章第几节）
4. **会话内记忆** — 同一对话中记住讨论的文章、章节、概念
5. **跨会话记忆** — 用户明天回来聊，AI 记得昨天讨论过什么
6. **全局知识图谱** — 内容 ↔ 问题 ↔ 答案 ↔ 用户之间的关联网络

## 2. 架构

```
POST /api/ai/chat (接口签名不变，内部增强)
       │
┌──────▼──────────────────────────────────────────┐
│           Context Builder (contextBuilder.ts)     │
│  输入: question + convId + userId + contentId    │
│  输出: 组装好的 messages[] + contextState        │
└──────┬──────────────────────────────────────────┘
       │
┌──────▼──────────────────────────────────────────┐
│         Memory Retriever (memoryRetriever.ts)     │
│  - getSessionContext()    会话上下文              │
│  - getCrossSessionMemories()  跨会话记忆          │
│  - getKnowledgeEdges()    知识关联                │
└──────┬──────────────────────────────────────────┘
       │
┌──────▼──────────────────────────────────────────┐
│         Structure Parser (structureParser.ts)     │
│  - parseStructure()     解析 Markdown 标题层级   │
│  - resolveFollowUp()    "第二章" → 具体章节      │
│  - getChapterChunks()   获取章节对应的 chunks     │
└──────┬──────────────────────────────────────────┘
       │
┌──────▼──────────────────────────────────────────┐
│           RAG Engine (ragEngine.ts, 增强)         │
│  + 结构化 chunk（headingPath 元数据）             │
│  + 追问自动解析                                   │
└──────┬──────────────────────────────────────────┘
       │
┌──────▼──────────────────────────────────────────┐
│           Memory Writer (memoryWriter.ts)          │
│  - writeMemory()        异步写入知识点记忆        │
│  - writeKnowledgeEdge() 写入知识边                │
│  - updateContextState() 更新会话上下文            │
└──────┬──────────────────────────────────────────┘
       │
┌──────▼──────────────────────────────────────────┐
│                  数据层                            │
│  knowledge_chunks (增强 metadata)                 │
│  user_memories (新表)                             │
│  knowledge_edges (新表)                           │
│  ai_messages (增加 context_state)                 │
│  ai_conversations (增加 context 字段)             │
└─────────────────────────────────────────────────┘
```

## 3. 数据模型

### 3.1 新表：user_memories

```sql
CREATE TABLE user_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  embedding VECTOR(1024),
  source_type VARCHAR(32) DEFAULT 'conversation',  -- conversation | content | explicit
  source_id UUID,
  memory_type VARCHAR(32) DEFAULT 'topic',          -- topic | fact | preference | question
  importance REAL DEFAULT 0.5,
  access_count INT DEFAULT 0,
  last_accessed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_user_memories_embedding ON user_memories USING hnsw (embedding vector_cosine_ops);
CREATE INDEX idx_user_memories_user_id ON user_memories(user_id);
```

### 3.2 新表：knowledge_edges

```sql
CREATE TABLE knowledge_edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type VARCHAR(32) NOT NULL,   -- content | question | user
  source_id UUID NOT NULL,
  target_type VARCHAR(32) NOT NULL,   -- content | question | user
  target_id UUID NOT NULL,
  edge_type VARCHAR(32) NOT NULL,     -- references | discusses | answers | similar_to
  weight REAL DEFAULT 0.5,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_knowledge_edges_source ON knowledge_edges(source_type, source_id);
CREATE INDEX idx_knowledge_edges_target ON knowledge_edges(target_type, target_id);
```

### 3.3 现有表增强

| 表 | 字段 | 类型 | 说明 |
|---|---|---|---|
| knowledge_chunks | metadata.headingPath | JSONB (已存在 metadata 列) | `["第一章", "1.1 概述"]` |
| knowledge_chunks | metadata.headingLevel | JSONB | `2` |
| ai_messages | context_state | JSONB (新增列) | 消息时的上下文快照 |
| ai_conversations | context_content_id | UUID (新增列) | 对话锚定的文章 |
| ai_conversations | context_type | VARCHAR(32) (新增列) | 上下文类型 |

**context_state JSONB 结构：**
```json
{
  "contentId": "uuid-xxx",
  "contentTitle": "高等数学入门",
  "currentChapter": 2,
  "chapterTitle": "导数的几何意义",
  "discussedChapters": [1, 2],
  "lastReferencedChapter": 2
}
```

## 4. 核心服务

### 4.1 structureParser.ts — 文章结构解析器

```
输入: 文章正文 (string)
输出: Structure { chapters: [{ heading, level, startIndex, endIndex }] }

职责:
- 解析 Markdown 标题层级 (## / ### / ####)
- 建立章节 → chunk 的映射关系
- 在索引时调用，将结构信息写入 chunk metadata
- 追问解析时用：用户说"第二章"→ 找到 headingLevel=2 的第二个标题
```

**接口：**
```ts
interface ChapterInfo {
  heading: string
  level: number        // 2=##, 3=###, 4=####
  chapterNumber: number // 同级别序号
  startOffset: number
  endOffset: number
}

function parseStructure(text: string): ChapterInfo[]
function resolveChapterRef(chapters: ChapterInfo[], ref: string): ChapterInfo | null
function getChapterChunks(chapter: ChapterInfo, chunks: Chunk[]): Chunk[]
```

### 4.2 memoryRetriever.ts — 记忆检索器

三个检索方法，在每次 chat 请求时依次调用：

```ts
// 1. 会话上下文：当前对话正在讨论什么
async function getSessionContext(convId: string): Promise<ContextState | null>

// 2. 跨会话记忆：用户历史上学过/问过什么相关的
async function getCrossSessionMemories(
  userId: string, queryEmbedding: number[], topK?: number
): Promise<UserMemory[]>

// 3. 知识边：跟当前内容有关联的问答/讨论
async function getKnowledgeEdges(contentId: string): Promise<KnowledgeEdge[]>
```

### 4.3 memoryWriter.ts — 记忆写入器

所有写入均为 fire-and-forget，不阻塞 chat 响应：

```ts
// 从 AI 回答中提取知识点，写入 user_memories
async function writeMemory(userId: string, question: string, answer: string, contextState?: ContextState): Promise<void>

// 写入知识边（内容 ↔ 问题 关联）
async function writeKnowledgeEdge(sourceType: string, sourceId: string, targetType: string, targetId: string, edgeType: string): Promise<void>

// 更新对话上下文状态
async function updateContextState(convId: string, state: ContextState): Promise<void>

// 用户反馈后更新记忆权重
async function boostMemory(memoryId: string, delta: number): Promise<void>
```

### 4.4 contextBuilder.ts — 上下文组装器

替代 ragEngine.ts 中直接拼 prompt 的逻辑：

```ts
interface BuildContextInput {
  question: string
  conversationId: string
  userId: string | null
  module?: string
  contextContentId?: string  // 文章内嵌问答时传入
}

interface BuildContextOutput {
  messages: ChatMessage[]
  contextState: ContextState | null
  structuredSummary?: StructuredSummary
}

async function buildContext(input: BuildContextInput): Promise<BuildContextOutput>
```

**组装流程（按优先级排列 prompt 内容）：**
1. System prompt（AI 角色定义 + 结构化输出要求）
2. 如果有 contextContentId → 解析文章结构
3. 查询会话上下文（memoryRetriever.getSessionContext）
4. 如果是追问 → FollowUpResolver 解析指代，改写问题
5. 查询跨会话记忆（memoryRetriever.getCrossSessionMemories）
6. 查询知识关联（memoryRetriever.getKnowledgeEdges）
7. 向量检索相关 chunks
8. 对话历史（最近 10 轮）
9. 当前用户问题

### 4.5 FollowUpResolver — 追问解析

当用户输入短消息（<15字）且包含以下模式时触发：

| 用户说 | 解析策略 | 改写为 |
|--------|---------|--------|
| "那第X章呢？" | 正则匹配 + structureParser | 定位当前文章第X章 |
| "它/这个是什么意思？" | 指代消解 → 上一轮 AI 回答的关键概念 | 解释[上一轮提到的概念] |
| "展开讲讲" | 查 contextState.currentChapter | 展开当前讨论的章节 |
| "之前聊过的XXX" | 跨会话记忆检索 | 用历史记忆回答 |
| "跟这个相关的还有什么" | knowledge_edges 查询 | 列出关联内容 |

## 5. 前端设计

### 5.1 改动文件

| 文件 | 改动 |
|------|------|
| `AIChatPanel.tsx` | 增加上下文指示器 + 追问建议按钮 |
| `AIAnswerCard.tsx` | 支持渲染结构化摘要（可展开章节卡片） |
| `AIAnswerCard.tsx` | Bot 图标替换为 `public/images/characters/base-portrait.png`（预留桌宠动态化） |
| `aiStore.ts` | 新增 contextState、suggestedFollowUps |
| `types/content.ts` | 新增 ContextState、StructuredSummary 类型 |
| `AIChatInput.tsx` | 增加追问建议快捷按钮行 |

### 5.2 新增组件

**AIContextIndicator.tsx** — 上下文指示器

聊天顶部小标签，显示当前对话锚定的文章和章节：
```
「正在讨论：高等数学入门 · 第二章 导数的几何意义」[×]
```
点击 × 可清除上下文，点击文章名可跳转原文。

### 5.3 结构化摘要卡片（在 AIAnswerCard 中）

当 AI 返回结构化摘要时，渲染为可展开的章节卡片：

```
┌─────────────────────────────────────────┐
│ 📖 高等数学入门 — 内容摘要              │
│                                         │
│ ▸ 第一章：函数与极限                    │
│   极限是微积分的基石，理解ε-δ定义...    │
│                                         │
│ ▸ 第二章：导数的几何意义  ← 当前        │
│   导数描述了函数在某点的瞬时变化率...    │
│                                         │
│ ▸ 第三章：微分中值定理                  │
│   罗尔定理、拉格朗日中值定理...          │
│                                         │
│ [展开第二章] [总结全文] [做几道题]      │
└─────────────────────────────────────────┘
```

### 5.4 类型定义

```ts
interface ContextState {
  contentId: string
  contentTitle: string
  currentChapter?: number
  chapterTitle?: string
  discussedChapters: number[]
  lastReferencedChapter?: number
}

interface StructuredSummary {
  title: string
  chapters: { heading: string; level: number; summary: string }[]
}

interface UserMemory {
  id: string
  content: string         // "用户理解了导数的几何意义"
  memoryType: 'topic' | 'fact' | 'preference' | 'question'
  importance: number
  createdAt: string
}

interface KnowledgeEdge {
  id: string
  sourceType: string
  targetType: string
  edgeType: 'references' | 'discusses' | 'answers' | 'similar_to'
  weight: number
  metadata: Record<string, unknown>
}
```

## 6. API 改动

**POST /api/ai/chat** — 接口签名不变，响应增强：

```json
// 当前响应
{ "conversationId": "...", "answer": "...", "citations": [...], "confidence": 0.85 }

// 增强后响应
{
  "conversationId": "...",
  "answer": "...",
  "citations": [...],
  "confidence": 0.85,
  "contextState": {                          // 新增
    "contentId": "uuid",
    "contentTitle": "高等数学入门",
    "currentChapter": 2,
    "chapterTitle": "导数的几何意义",
    "discussedChapters": [1, 2]
  },
  "structuredSummary": {                     // 新增（当问题为"总结"/"摘要"时返回）
    "title": "高等数学入门",
    "chapters": [
      { "heading": "第一章：函数与极限", "level": 2, "summary": "..." },
      { "heading": "第二章：导数的几何意义", "level": 2, "summary": "..." }
    ]
  },
  "suggestedFollowUps": [                    // 新增
    "展开第二章",
    "举个例子说明",
    "第三章讲了什么？"
  ],
  "relatedMemories": [                       // 新增（跨会话记忆命中时返回）
    "你上周学习过极限的定义",
    "你在社区问过类似的问题"
  ]
}
```

## 7. 记忆写入时机

```
每次 POST /api/ai/chat 完成后（fire-and-forget）:
├── 1. LLM 提取知识点摘要 → INSERT INTO user_memories
├── 2. 如果有 contextContentId → INSERT INTO knowledge_edges
├── 3. 更新 ai_messages.context_state（用户消息和 AI 消息各一条）
├── 4. 更新 ai_conversations.context_content_id

用户反馈触发:
├── "有帮助" → 找到对应 user_memory，importance += 0.2
└── "无帮助" → importance -= 0.1

定时任务（可选，后续实现）:
└── 每日凌晨对高 importance 记忆做 embedding 回填（如果实时写入未 embed）
```

## 8. 文件清单

### 新建文件（后端）
- `server/sql/026_user_memories.sql` — user_memories 表
- `server/sql/027_knowledge_edges.sql` — knowledge_edges 表
- `server/sql/028_ai_messages_context.sql` — ai_messages / ai_conversations 新增列
- `server/src/services/ai/structureParser.ts` — 文章结构解析器
- `server/src/services/ai/memoryRetriever.ts` — 记忆检索器
- `server/src/services/ai/memoryWriter.ts` — 记忆写入器
- `server/src/services/ai/contextBuilder.ts` — 上下文组装器
- `server/src/services/ai/__tests__/structureParser.test.ts`
- `server/src/services/ai/__tests__/memoryRetriever.test.ts`

### 修改文件（后端）
- `server/src/services/ai/ragEngine.ts` — 委托给 contextBuilder
- `server/src/routes/ai.ts` — 调用 contextBuilder + 响应增加新字段
- `server/src/services/ai/chunker.ts` — 支持传入结构信息
- `server/src/services/knowledgeSync/indexer.ts` — 索引时解析结构

### 新建文件（前端）
- `src/components/ai/AIContextIndicator.tsx` — 上下文指示器

### 修改文件（前端）
- `src/components/ai/AIChatPanel.tsx` — 上下文指示器 + 追问建议
- `src/components/ai/AIAnswerCard.tsx` — 结构化摘要渲染 + 头像替换
- `src/store/aiStore.ts` — 新增 contextState、suggestedFollowUps
- `src/types/content.ts` — 新增类型定义

## 9. 与桌宠的集成预留

- AI 聊天头像当前使用 `public/images/characters/base-portrait.png`（静态照片）
- 后续桌宠动态化后，将头像组件替换为动画 sprite
- `contextState` 可被桌宠读取，让桌宠根据当前讨论内容做出反应（如"在学习时翻书"、"答对时开心"）

## 10. 后续方向

本设计完成后，依次进入：
- 方向 2：主动智能体（行为分析 + 内容推送）—— 可复用 user_memories 表
- 方向 3：写作助手（润色 + 排版 + 引用）—— 可复用 structureParser
- 方向 4：学习路径规划 —— 可复用 knowledge_edges 图
- 方向 5：多模态问答 —— 独立模块，与本设计正交
