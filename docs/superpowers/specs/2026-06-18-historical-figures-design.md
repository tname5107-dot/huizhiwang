# 历史名人堂 — 设计方案

## 概述

在汇知网中新增"名人堂"功能。用户可以与历史上伟大的思想家（高斯、牛顿、爱因斯坦、孔子等）进行深度角色扮演式对话。AI 模拟名人的语气、思想和知识边界，基于真实著作和传记资料回答问题。

## 核心理念

**书驱动名人** — 上传《几何原本》，欧几里得就"活"了；上传《小逻辑》，黑格尔就出现了。平台内容越丰富，可对话的名人就越多。

## 技术架构

### 在汇知网中的位置

```
汇知网
├── 知无涯
├── 资讯
├── 社区 ▼
│   ├── 社区广场
│   └── 协作
├── 专栏
├── 🏛️ 名人堂 ← 新增
└── 🔴AI工具 ▼
    ├── AI问答 ← 可切换到名人模式
    ├── 学习
    └── 写作
```

导航栏调整：协作并入社区下拉，专栏独立，新增名人堂入口。

### 复用现有基础设施

| 组件 | 复用 |
|------|------|
| RAG 引擎 | `server/src/services/ai/ragEngine.ts` — 完整管线 |
| 向量搜索 | pgvector + HNSW 索引 (`knowledge_chunks` 的架构) |
| LLM 调用 | 通义千问 qwen-plus（已接入，免费额度） |
| Embedding | Ollama 本地 bge-m3（免费） |
| 对话系统 | `/api/ai/chat` 对话框架 |
| 用户体系 | 现有认证 + 学习记录 |

## 数据模型

### 新增表

**1. `figures` — 名人元数据**

```sql
CREATE TABLE figures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  name_en VARCHAR(100),
  era VARCHAR(50),
  fields JSONB DEFAULT '[]',
  avatar VARCHAR(500),
  bio TEXT,
  quotes JSONB DEFAULT '[]',
  system_prompt TEXT,
  search_keywords JSONB DEFAULT '[]',
  status VARCHAR(20) DEFAULT 'draft',  -- draft | published | hidden
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**2. `figure_sources` — 资料来源**

```sql
CREATE TABLE figure_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  figure_id UUID NOT NULL REFERENCES figures(id) ON DELETE CASCADE,
  source_type VARCHAR(30) NOT NULL,  -- 'wikipedia' | 'book' | 'article' | 'manual'
  title VARCHAR(300),
  url VARCHAR(1000),
  raw_text TEXT,
  weight INTEGER DEFAULT 5,          -- 10=本人著作, 8=权威传记, 5=百科, 3=二手资料
  chunk_count INTEGER DEFAULT 0,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

**3. `figure_chunks` — 知识片段（向量化）**

```sql
CREATE TABLE figure_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  figure_id UUID NOT NULL REFERENCES figures(id) ON DELETE CASCADE,
  source_id UUID REFERENCES figure_sources(id) ON DELETE SET NULL,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding VECTOR(1024),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_figure_chunks_embedding ON figure_chunks
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 200);
```

### 关系

```
figures (1) ────< figure_sources (N) ────< figure_chunks (N)
   │
   │ 一个 system_prompt 定义"灵魂"
   │ 多份资料来源提供"弹药"
   │
   └─ RAG 检索时限定 figure_id，只搜索该人物的知识
```

## 风格模拟：两层机制

### 第一层：System Prompt — 定义人格

每个名人有一个精心编写的 System Prompt，包含：
- 身份声明（我是谁，什么时代）
- 说话风格（严谨/幽默/好辩/谦逊）
- 核心信念与名言
- 知识边界（只知道某年之前的事）
- 重要贡献列表

### 第二层：RAG 知识检索 — 提供事实依据

用户提问时，系统从 `figure_chunks` 中向量搜索相关片段，注入 LLM 上下文。这确保 AI 基于真实资料回答，不编造。

### 质量保证

- 每个 chunk 记录来源（哪本书、哪一页），用户可追溯
- System Prompt 明确划定知识边界，防止 AI "穿越"
- 复用现有 `/api/ai/feedback` 反馈机制
- System Prompt 逐人打磨，非模板套用

## 知识管线

### 完整流程

```
1. 创建名人 → 输入名字 → Wikipedia API 自动填充基础信息
2. 添加资料 → 自动抓取(Wikipedia全文 + 古腾堡 + ctext) + 手动上传PDF
3. 文本处理 → 清洗 → chunker切分(500-800字, 重叠100字) → embedding向量化
4. 激活名人 → status改为published → 出现在名人堂 → 用户可以聊天
```

### 数据源

| 数据源 | 内容 | 适用名人 |
|--------|------|---------|
| Wikipedia API | 生平、成就 | 全部 |
| Wikiquote | 名言 | 西方名人 |
| 古腾堡计划 | 公版书全文 | 西方名人 |
| 中国哲学书电子化计划 (ctext) | 中国古籍全文 | 孔子、王阳明、墨子 |
| 手动上传 | PDF、文本文件 | 全部（补充核心著作） |

### 自动生成 System Prompt

基于 Wikipedia 数据，系统自动填充：姓名、时代、领域、主要贡献、名言。生成初稿后由人工润色。

## API 设计

### 新增路由：`server/src/routes/figures.ts`

**公开展示：**
- `GET /api/figures` — 名人列表（支持 `?field=` `?era=` 筛选）
- `GET /api/figures/:id` — 名人详情（含完整 bio、quotes、资料来源列表）

**对话：**
- `POST /api/figures/:id/chat` — 与名人对话
  - 请求：`{ conversationId?, message }`
  - 流程：读 system_prompt → 向量搜索 figure_chunks → 组装上下文 → LLM 生成
  - 返回：`{ conversationId, answer, citations, confidence }`
- `GET /api/figures/:id/conversations` — 对话列表
- `GET /api/figures/:id/conversations/:convId` — 消息记录

**后台管理（admin）：**
- `POST /api/admin/figures` — 创建名人（只传 name 则自动 Wikipedia 填充）
- `PUT /api/admin/figures/:id` — 编辑名人
- `POST /api/admin/figures/:id/sources` — 添加资料来源（文本或文件上传，自动触发索引）
- `POST /api/admin/figures/:id/crawl` — 触发自动抓取
- `POST /api/admin/figures/:id/reindex` — 重新索引
- `DELETE /api/admin/figures/:id` — 删除名人及关联数据

**修改现有路由：**
- `POST /api/ai/chat` — 新增可选参数 `{ figureId? }`，传入则切换到该名人的 system_prompt + 知识库

## 前端页面

### 名人堂 `/figures`
- 卡片网格布局，每张卡片：头像、名字、一句话描述、领域标签
- 顶部分类筛选：`[全部] [数学] [物理] [哲学] [中国] [西方]`

### 名人详情 `/figures/:id`
- 桌面端：左侧简介区（头像、生平、代表著作、名言） + 右侧对话区
- 移动端：上下排列
- 对话区复用现有 AI 对话组件
- AI 回答标注引用来源

### AI 问答页增强
- 顶部新增对话对象选择器：`[通用AI助手 ▾]`，可切换到任何已激活的名人
- 底部"进入名人堂"引导入口

## LLM 配置策略

### MVP 阶段

| 用途 | 模型 | 费用 |
|------|------|------|
| 聊天 | 通义千问 qwen-plus | 🆓 每月 100 万 token |
| Embedding | Ollama bge-m3（本地） | 🆓 |

### 升级路径

代码已预留切换接口，修改环境变量即可：

```bash
# DeepSeek V3（付费，效果更好）
LLM_PROVIDER_TYPE=deepseek
DEEPSEEK_MODEL=deepseek-chat

# 通义千问 Max（付费）
LLM_PROVIDER_TYPE=qwen
DASHSCOPE_CHAT_MODEL=qwen-max

# 未来豆包
LLM_PROVIDER_TYPE=doubao
```

## 第一批名人（9 位）

| 名人 | 领域 | 时代 | 核心资料需求 |
|------|------|------|------------|
| 高斯 | 数学、物理、天文 | 1777-1855 | 《算术研究》、传记 |
| 牛顿 | 数学、物理 | 1643-1727 | 《自然哲学的数学原理》 |
| 爱因斯坦 | 物理学 | 1879-1955 | 《相对论的意义》、文集 |
| 阿德勒 | 心理学 | 1870-1937 | 《自卑与超越》 |
| 福柯 | 哲学 | 1926-1984 | 《词与物》《规训与惩罚》 |
| 苏格拉底 | 哲学 | 前470-前399 | 柏拉图对话录 |
| 孔子 | 哲学 | 前551-前479 | 《论语》 |
| 王阳明 | 哲学 | 1472-1529 | 《传习录》 |
| 墨子 | 哲学、科学 | 前470-前391 | 《墨子》 |

## 不包含的内容

- 移动端独立 App
- 名人语音对话
- 名人之间的对话模拟（如"高斯 vs 牛顿"）
- 用户自定义创建名人
- 名人时间线可视化
