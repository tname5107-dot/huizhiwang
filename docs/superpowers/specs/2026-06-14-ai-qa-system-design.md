# 汇知网 AI 智能问答系统 — 设计文档

## 概述

为汇知网构建 AI 驱动的智能问答系统，支持全站知识库检索 + 各模块限定范围问答 + 专栏内容展示。采用可升级架构：v1 使用 pgvector + DeepSeek，预留接口未来切换 Qdrant/豆包。

## 功能范围

### 三层面覆盖

| 层面 | 路由 | 知识范围 | 交互形式 |
|------|------|---------|---------|
| 悬浮窗 | 各模块页面内 | 限定当前模块 | 侧边栏/弹窗 |
| 独立问答页 | `/ai-qa` | 全知识库 | 完整聊天界面 |
| 专栏板块 | `/ai-column` | 专栏内容 + 发布 | 文章列表 + 详情 |

### AI 能力

- **RAG 问答**：基于知识库的检索增强生成
- **引用溯源**：每个回答标注来源文档链接
- **置信度评分**：低置信度回答诚实告知"不确定"
- **对话历史**：多轮对话上下文记忆
- **反馈闭环**：用户评价 → 质量追踪

## 架构设计

### 可升级三层抽象

```
前端 (React)
  └── POST /api/ai/chat
AI Router (Express)
  ├── VectorStore (interface)  ──→ pgvector (v1) / Qdrant (v2)
  ├── LLMProvider (interface)  ──→ DeepSeek (v1) / 豆包 (v2)
  └── KnowledgeSource (interface) → 内容表 / 爬虫 / 专栏
```

### 关键接口

```ts
// VectorStore - 向量存储抽象
interface IVectorStore {
  search(query: string, topK: number, filter?: SearchFilter): Promise<SearchResult[]>;
  upsert(documents: Document[]): Promise<void>;
  delete(ids: string[]): Promise<void>;
  count(): Promise<number>;
}

// LLMProvider - 大模型抽象
interface ILLMProvider {
  chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResponse>;
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}
```

### 升级路径

切换向量库只需：实现 `qdrant.ts` → 改 `factory.ts` 一行配置 → 重启。业务代码零改动。

## 数据库设计

### pgvector 迁移 (020)

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id INTEGER REFERENCES contents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding VECTOR(1536),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX ON knowledge_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX ON knowledge_chunks (content_id);
CREATE INDEX ON knowledge_chunks ((metadata->>'module'));
```

### AI 对话历史表

```sql
CREATE TABLE ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  title TEXT DEFAULT '新对话',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  citations JSONB DEFAULT '[]',
  confidence REAL,
  feedback TEXT CHECK (feedback IN ('helpful', 'not_helpful', NULL)),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

## 项目文件结构

```
server/src/
  services/ai/
    vectorStore/
      interface.ts          # IVectorStore
      pgvector.ts           # pgvector 实现
      factory.ts            # 配置驱动选择
    llmProvider/
      interface.ts          # ILLMProvider
      deepseek.ts           # DeepSeek 实现
      factory.ts
    ragEngine.ts            # RAG 管线（检索→组装→调用→后处理）
    chunker.ts              # 文档切片 + 元数据标注
    citationManager.ts      # 引用溯源 + 置信度
  services/knowledgeSync/
    indexer.ts              # 新内容自动入库
    scheduler.ts            # 定时全量/增量重建
  routes/ai.ts              # /api/ai/* 路由
  sql/020_knowledge_chunks.sql

src/
  pages/AIQAPage.tsx        # 独立问答页 /ai-qa
  pages/AIColumnPage.tsx    # 专栏板块 /ai-column
  components/ai/
    AIFloatingButton.tsx    # 悬浮按钮（各模块通用）
    AIChatPanel.tsx         # 问答面板
    AIAnswerCard.tsx        # 回答卡片（含引用）
    AIColumnCard.tsx        # 专栏文章卡片
    AIChatInput.tsx         # 输入框组件
    AIConversationList.tsx  # 对话历史列表
  store/aiStore.ts          # AI 状态管理
  types/ai.ts               # AI 相关类型
```

## RAG 管线设计

### 检索流程

```
用户提问
  → Embedding 向量化
  → pgvector cosine 相似度搜索 (topK=5)
  → 关键词 BM25 补充检索 (topK=3)
  → 合并去重排序
  → 组装 prompt（system + context + history + question）
  → 调 LLM
  → 后处理（提取引用、计算置信度）
  → 返回 { answer, citations, confidence }
```

### 文档切片策略

- 按段落 `\n\n` 切分
- 最大 chunk 512 tokens
- 相邻 chunk 重叠 50 tokens
- 元数据：来源 URL、所属模块、内容 ID、发布时间

### 防幻觉机制

1. **引用溯源**：LLM 必须在回答中引用来源，前端展示可点击链接
2. **置信度阈值**：综合向量相似度 + LLM 自身置信度，低于阈值回复"暂未找到相关信息"
3. **来源绑定**：无匹配文档的问题返回"该问题超出我的知识范围"

## API 设计

### POST /api/ai/chat

```ts
// 请求
{ conversationId?: string, message: string, module?: 'knowledge'|'community'|'collaboration'|'news' }

// 响应（SSE 流式或 JSON）
{ conversationId: string, answer: string, citations: Citation[], confidence: number }
```

### GET /api/ai/conversations
### GET /api/ai/conversations/:id
### DELETE /api/ai/conversations/:id
### POST /api/ai/feedback — 提交评价
### POST /api/ai/index — 触发知识索引（管理端）

## 前端设计

### AIQAPage（独立问答页）

- 左侧对话列表（可折叠）
- 中间主聊天区域
- 底部输入框 + 模块范围选择器
- 每个回答卡片含引用链接 + 评价按钮

### AIFloatingButton（悬浮窗）

- 右下角悬浮 💬 按钮
- 点击展开侧边栏聊天面板
- 自动限定当前模块知识范围
- 最小化不影响浏览

### AIColumnPage（专栏板块）

- 专栏文章列表（分页）
- 文章详情页
- 发布入口（管理端）
- AI 生成内容标记

## 实施计划

按 4 个阶段推进：

| 阶段 | 内容 | 预计文件数 |
|------|------|-----------|
| Phase 1 | 数据库 + 基础设施（pgvector, 接口, 工厂） | 8 |
| Phase 2 | RAG 管线 + API 路由 | 6 |
| Phase 3 | 前端界面（问答页 + 悬浮窗 + 专栏） | 10 |
| Phase 4 | 知识同步 + 测试 + 部署 | 5 |

## 关键决策

1. **DeepSeek v1**：已在用，成本低，中文好，API 兼容 OpenAI
2. **pgvector HNSW**：百万级向量够用，零额外运维
3. **接口抽象先行**：v1 只有 pgvector 和 DeepSeek，但代码写成分层
4. **SSE 流式**：后续优化，v1 用 JSON 同步返回
5. **专栏独立板块**：非简单聚合页，有独立内容体系和展示
