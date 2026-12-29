# 专栏系统 V1 — 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 跑通"一个问题 → 一篇文章"全链路：管理后台输入问题 → AI 4阶段生成高质量文章 → 人工审核 → 发布到 `/column` → 自动同步知识库

**Architecture:** 复用 contents 表（`content_type='column'`），extra JSONB 存储专栏特有字段（source_question, outline, citations, hot_score）。4 阶段生成流水线（深度搜索→提纲生成→逐段正文撰写→润色打磨）作为独立服务模块，通过 `/api/column` 路由暴露。前端 `/column` 公开列表+详情页，`/admin/column` 管理流水线触发+审核。

**Tech Stack:** Express 4 + TypeScript + PostgreSQL + Ollama (qwen2.5:7b 免费主力) + DeepSeek API (正文撰写/润色阶段) + React 19 + shadcn/ui + Zustand

---

## File Structure

| 文件 | 职责 |
|------|------|
| `server/sql/024_column_support.sql` | ALTER content_type CHECK 约束添加 'column' |
| `server/src/services/column/prompts.ts` | 4 阶段 prompt 模板 + 固定文章模板结构 |
| `server/src/services/column/pipeline.ts` | 流水线编排器：串联 4 阶段、状态回调 |
| `server/src/routes/column.ts` | API 路由：生成触发、列表、详情、审核 |
| `server/src/app.ts` [MODIFY] | 注册 `/api/column` 路由 |
| `src/types/content.ts` [MODIFY] | 添加 ColumnArticle 类型 |
| `src/store/columnStore.ts` | 专栏列表 Zustand store |
| `src/pages/ColumnPage.tsx` | `/column` 公开列表页 |
| `src/pages/ColumnDetailPage.tsx` | `/column/:id` 公开详情页 |
| `src/pages/admin/ColumnManagePage.tsx` | 管理后台：输入问题 → 触发生成 → 预览 → 审核 |
| `src/App.tsx` [MODIFY] | 添加 `/column`、`/column/:id`、`/admin/column` 路由 |
| `src/components/common/index.ts` [MODIFY] | 导出新组件（如有） |

---

### Task 1: 数据库迁移 — 支持 content_type='column'

**Files:**
- Create: `server/sql/024_column_support.sql`

- [ ] **Step 1: 创建迁移 SQL 文件**

```sql
-- 024_column_support: Add 'column' content_type support
-- 1. Drop existing CHECK constraint and re-add with 'column' included
-- The constraint name may vary; use a DO block for safety

DO $$
DECLARE
    constraint_name text;
BEGIN
    SELECT con.conname INTO constraint_name
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    WHERE rel.relname = 'contents'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) LIKE '%content_type%';

    IF constraint_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE contents DROP CONSTRAINT %I', constraint_name);
    END IF;
END $$;

ALTER TABLE contents ADD CONSTRAINT contents_content_type_check
    CHECK (content_type IN ('knowledge', 'community', 'collaboration', 'news', 'column'));
```

- [ ] **Step 2: 执行迁移**

Run:
```bash
psql "$DATABASE_URL" -f server/sql/024_column_support.sql
```

Expected: `ALTER TABLE` 成功，无报错

- [ ] **Step 3: 验证迁移**

Run:
```bash
node -e "
const { pool } = require('./server/src/db/pool.js');
pool.query(\"INSERT INTO contents (content_type, title, body, author_id) VALUES ('column', 'test', 'test', (SELECT id FROM users LIMIT 1))\")
  .then(() => console.log('OK: column insert succeeded'))
  .catch(e => console.error('FAIL:', e.message))
  .finally(() => pool.end());
"
```

Expected: `OK: column insert succeeded`

- [ ] **Step 4: Commit**

```bash
git add server/sql/024_column_support.sql
git commit -m "feat: add column content_type support to contents table"
```

---

### Task 2: 专栏 Prompt 模板 — 4 阶段 + 固定文章结构

**Files:**
- Create: `server/src/services/column/prompts.ts`

- [ ] **Step 1: 创建 prompts.ts 文件**

```typescript
// Column pipeline prompts — 4-stage article generation with fixed template structure
// Stage 1-2 use local Ollama (free), Stage 3-4 use API (quality-critical)

// ── Fixed Article Template ──
export const ARTICLE_TEMPLATE = `请按以下结构组织文章：

# [问题标题]

## 引言（共情 + 问题重述）
用温暖的"学长/学姐"口吻，表达对读者困惑的理解，简要重述问题，让读者感到被看见。

## 核心解答（3-5 个章节，逐层深入）
每个章节一个小标题，从基础概念逐步深入到高级理解。用具体例子、类比帮助理解。

## 总结（关键要点回顾）
用 3-5 条要点总结全文核心内容，方便读者快速回顾。

## 延伸阅读（推荐相关资源）
推荐 2-3 本相关书籍、课程或学习资源。

---
*本文由 AI 辅助生成，经人工审核后发布*`

// ── Stage 1: Deep Search ──
export const DEEP_SEARCH_SYSTEM = `你是一位资深教育研究员，负责为学生学习问题搜集参考资料。

任务：根据用户提出的学习问题，从你的知识库中整理一份结构化的参考资料清单。

要求：
1. 列出与问题相关的核心概念、定理、公式
2. 提供该领域公认的权威教材或参考书
3. 指出常见的理解误区和易错点
4. 如果适用，给出不同难度层次的学习路径（入门→进阶→深入）
5. 用中文输出，条理清晰，但不要写成完整文章——这只是一份参考资料清单`

export function deepSearchPrompt(question: string): string {
  return `学生学习问题：${question}

请为上述问题整理一份详细的参考资料清单，帮助后续写作一篇高质量解答文章。`
}

// ── Stage 2: Outline Generation ──
export const OUTLINE_SYSTEM = `你是一位经验丰富的教育内容策划，负责为解答文章设计提纲。

任务：根据学生问题和参考资料，设计一个 3-5 章节的文章提纲。

要求：
1. 每个章节有一个吸引人的小标题
2. 标注每个章节的核心观点和关键论据
3. 章节之间有逻辑递进关系（从易到难、从概念到应用）
4. 控制文章总长度在 2000-4000 字范围内
5. 用 JSON 格式输出：{ "title": "文章标题", "chapters": [{ "heading": "章节标题", "keyPoints": ["要点1", "要点2"] }] }`

export function outlinePrompt(question: string, researchMaterial: string): string {
  return `学生问题：${question}

参考资料：
${researchMaterial}

请为解答上述问题的文章设计一个详细的章节提纲。`
}

// ── Stage 3: Section Writing (per chapter) ──
export const SECTION_SYSTEM = `你是一位深受学生喜爱的学习导师（称呼自己为"学长"或"学姐"），擅长用温暖、鼓励的口吻讲解复杂的知识点。

要求：
1. 以"学长/学姐"的第一人称视角写作
2. 使用生活化的比喻和具体例子，让抽象概念变得直观
3. 适当插入"敲黑板"式的重点提示
4. 鼓励读者，传递"你也能学会"的信心
5. 该章节控制在 400-800 字
6. 只写这个章节的内容，不要写全文的引言和总结`

export function sectionPrompt(
  question: string,
  chapterHeading: string,
  chapterKeyPoints: string[],
  researchMaterial: string,
  previousSections: string,
  isFirstChapter: boolean,
): string {
  const contextIntro = isFirstChapter
    ? '这是文章的第一章。请先写一个简短的引入段落，自然地过渡到本章内容。'
    : `前面章节的内容摘要：\n${previousSections}\n\n请确保本章内容与前文自然衔接。`

  return `学生问题：${question}

参考资料：
${researchMaterial}

当前章节：${chapterHeading}
章节要点：${chapterKeyPoints.join('、')}

${contextIntro}

请撰写本章节的正文内容。`
}

// ── Stage 4: Polish ──
export const POLISH_SYSTEM = `你是一位资深文字编辑，擅长打磨文章使其流畅、温暖、有感染力。

任务：打磨以下 AI 生成的文章草稿，使其成为一篇高质量的学习解答文章。

要求：
1. 统一语气——温暖的"学长/学姐"口吻贯穿全文
2. 修复章节之间的衔接，添加过渡句
3. 检查并修正重复内容或逻辑跳跃
4. 为文章写一个引人入胜的标题（如需要）
5. 在末尾添加"本文由 AI 辅助生成，经人工审核后发布"
6. 保持所有技术内容的准确性，不要改变事实性信息
7. 输出完整的最终文章，按模板结构组织`

export function polishPrompt(rawDraft: string, question: string): string {
  return `原始问题：${question}

AI 草稿：
${rawDraft}

${ARTICLE_TEMPLATE}

请按上述模板结构，将草稿打磨成最终文章。`
}
```

- [ ] **Step 2: 验证编译**

Run:
```bash
cd server && npx tsc --noEmit src/services/column/prompts.ts
```

Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/column/prompts.ts
git commit -m "feat: add column 4-stage prompt templates"
```

---

### Task 3: 专栏流水线编排器 — 4 阶段生成引擎

**Files:**
- Create: `server/src/services/column/pipeline.ts`

- [ ] **Step 1: 创建 pipeline.ts 文件**

```typescript
// Column pipeline — orchestrates the 4-stage article generation flow
// Stage 1: Deep Search → Stage 2: Outline → Stage 3: Section Writing → Stage 4: Polish
import { getLLMProvider } from '../ai/llmProvider/factory.js'
import type { ILLMProvider, ChatMessage } from '../ai/llmProvider/interface.js'
import {
  DEEP_SEARCH_SYSTEM, deepSearchPrompt,
  OUTLINE_SYSTEM, outlinePrompt,
  SECTION_SYSTEM, sectionPrompt,
  POLISH_SYSTEM, polishPrompt,
} from './prompts.js'

export interface PipelineInput {
  question: string
  /** Optional admin-provided context or requirements */
  adminNote?: string
}

export interface ChapterOutline {
  heading: string
  keyPoints: string[]
}

export interface Outline {
  title: string
  chapters: ChapterOutline[]
}

export interface PipelineStage {
  stage: number
  name: string
  status: 'pending' | 'running' | 'done' | 'error'
  output?: string
  error?: string
}

export interface PipelineOutput {
  title: string
  content: string
  outline: Outline
  researchMaterial: string
  stages: PipelineStage[]
}

/** Progress callback: fires after each stage completes */
export type ProgressCallback = (stages: PipelineStage[]) => void

/**
 * Run the full 4-stage column article generation pipeline.
 * Stages 1-2 use local Ollama (free), Stages 3-4 use the configured LLM provider.
 * The provider for stages 3-4 can be overridden via config (DeepSeek for quality).
 */
export async function runColumnPipeline(
  input: PipelineInput,
  onProgress?: ProgressCallback,
): Promise<PipelineOutput> {
  const llm = getLLMProvider()
  const stages: PipelineStage[] = [
    { stage: 1, name: '深度搜索', status: 'pending' },
    { stage: 2, name: '提纲生成', status: 'pending' },
    { stage: 3, name: '正文撰写', status: 'pending' },
    { stage: 4, name: '润色打磨', status: 'pending' },
  ]

  const updateStage = (i: number, update: Partial<PipelineStage>) => {
    stages[i] = { ...stages[i], ...update }
    onProgress?.(stages)
  }

  // ── Stage 1: Deep Search ──
  updateStage(0, { status: 'running' })
  let researchMaterial: string
  try {
    const researchResp = await llm.chat([
      { role: 'system', content: DEEP_SEARCH_SYSTEM },
      { role: 'user', content: deepSearchPrompt(input.question) },
    ], { temperature: 0.3, maxTokens: 2048 })
    researchMaterial = researchResp.content
    updateStage(0, { status: 'done', output: researchMaterial })
  } catch (err: any) {
    updateStage(0, { status: 'error', error: err.message })
    throw new Error(`Stage 1 (深度搜索) 失败: ${err.message}`)
  }

  // ── Stage 2: Outline Generation ──
  updateStage(1, { status: 'running' })
  let outline: Outline
  try {
    const outlineResp = await llm.chat([
      { role: 'system', content: OUTLINE_SYSTEM },
      { role: 'user', content: outlinePrompt(input.question, researchMaterial) },
    ], { temperature: 0.3, maxTokens: 1024 })
    // Parse JSON from LLM response (handle markdown code blocks)
    const jsonStr = outlineResp.content
      .replace(/```json\s*/g, '')
      .replace(/```\s*/g, '')
      .trim()
    outline = JSON.parse(jsonStr) as Outline
    if (!outline.title || !outline.chapters?.length) {
      throw new Error('提纲解析失败：缺少 title 或 chapters')
    }
    updateStage(1, { status: 'done', output: JSON.stringify(outline) })
  } catch (err: any) {
    updateStage(1, { status: 'error', error: err.message })
    throw new Error(`Stage 2 (提纲生成) 失败: ${err.message}`)
  }

  // ── Stage 3: Section Writing (per chapter) ──
  updateStage(2, { status: 'running' })
  const sections: string[] = []
  try {
    for (let i = 0; i < outline.chapters.length; i++) {
      const ch = outline.chapters[i]
      const previousSections = sections.join('\n\n---\n\n')
      const isFirstChapter = i === 0

      const sectionResp = await llm.chat([
        { role: 'system', content: SECTION_SYSTEM },
        {
          role: 'user',
          content: sectionPrompt(
            input.question,
            ch.heading,
            ch.keyPoints,
            researchMaterial,
            previousSections,
            isFirstChapter,
          ),
        },
      ], { temperature: 0.7, maxTokens: 2048 })

      sections.push(`## ${ch.heading}\n\n${sectionResp.content}`)
    }
    updateStage(2, { status: 'done', output: sections.join('\n\n') })
  } catch (err: any) {
    updateStage(2, { status: 'error', error: err.message })
    throw new Error(`Stage 3 (正文撰写) 失败: ${err.message}`)
  }

  // Assemble raw draft before polish
  const rawDraft = `# ${outline.title}\n\n${sections.join('\n\n')}`

  // ── Stage 4: Polish ──
  updateStage(3, { status: 'running' })
  let finalContent: string
  try {
    const polishResp = await llm.chat([
      { role: 'system', content: POLISH_SYSTEM },
      { role: 'user', content: polishPrompt(rawDraft, input.question) },
    ], { temperature: 0.5, maxTokens: 4096 })
    finalContent = polishResp.content
    updateStage(3, { status: 'done', output: finalContent })
  } catch (err: any) {
    updateStage(3, { status: 'error', error: err.message })
    throw new Error(`Stage 4 (润色打磨) 失败: ${err.message}`)
  }

  return {
    title: outline.title,
    content: finalContent,
    outline,
    researchMaterial,
    stages,
  }
}
```

- [ ] **Step 2: 验证编译**

Run:
```bash
cd server && npx tsc --noEmit src/services/column/pipeline.ts
```

Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/services/column/pipeline.ts
git commit -m "feat: add column 4-stage pipeline orchestrator"
```

---

### Task 4: 专栏 API 路由

**Files:**
- Create: `server/src/routes/column.ts`

- [ ] **Step 1: 创建 column.ts 路由文件**

```typescript
// Column routes — article generation pipeline, list, detail, review
import { Router } from 'express'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { pool } from '../db/pool.js'
import { runColumnPipeline } from '../services/column/pipeline.js'
import { AUTHOR_SELECT, ITEM_SELECT_BASE, timeFilter, sortClause, ATOMIC_LIKE_TOGGLE, ATOMIC_BOOKMARK_TOGGLE, COMMENT_QUERY } from '../utils/queryHelpers.js'
import { createComment } from '../services/contentService.js'
import { blockMuteFilter } from '../utils/blockFilter.js'

export const columnRouter = Router()

const ITEM_SELECT = `
  ${ITEM_SELECT_BASE},
  c.extra->>'source_question' AS "sourceQuestion",
  c.extra->>'hot_score' AS "hotScore",
  c.extra->'outline' AS "outline",
  c.extra->'citations' AS "citations",
  c.extra->>'ai_pipeline_version' AS "aiPipelineVersion"
`

// ── POST /api/column/generate — Trigger AI article generation (admin only) ──
columnRouter.post('/generate', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { question, adminNote } = req.body
    if (!question?.trim()) {
      res.status(400).json({ error: '问题不能为空' })
      return
    }

    // Respond immediately — pipeline runs async
    // Create a placeholder content record
    const { rows: [content] } = await pool.query(
      `INSERT INTO contents (content_type, title, body, extra, author_id, source, status)
       VALUES ($1, $2, $3, $4, $5, 'admin', 'pending')
       RETURNING id`,
      [
        'column',
        question.trim().slice(0, 200),
        '', // body filled after pipeline completes
        JSON.stringify({
          source_question: question.trim(),
          ai_pipeline_version: '1.0',
        }),
        req.user!.userId,
      ]
    )

    res.json({
      contentId: content.id,
      message: 'AI 生成已触发，完成后将自动更新文章内容',
    })

    // Run pipeline in background
    runColumnPipeline({ question: question.trim(), adminNote })
      .then(async (result) => {
        await pool.query(
          `UPDATE contents
           SET title = $1, body = $2, extra = extra || $3::jsonb, updated_at = NOW()
           WHERE id = $4`,
          [
            result.title,
            result.content,
            JSON.stringify({
              outline: result.outline,
              source_question: question.trim(),
              ai_pipeline_version: '1.0',
            }),
            content.id,
          ]
        )
        console.log(`Column pipeline completed for content ${content.id}: "${result.title}"`)
      })
      .catch(async (err) => {
        console.error(`Column pipeline failed for content ${content.id}:`, err)
        await pool.query(
          `UPDATE contents
           SET body = $1, extra = extra || $2::jsonb, updated_at = NOW()
           WHERE id = $3`,
          [
            `生成失败：${err.message}`,
            JSON.stringify({ pipeline_error: err.message }),
            content.id,
          ]
        )
      })
  } catch (err) {
    console.error('POST /api/column/generate error:', err)
    res.status(500).json({ error: '触发生成失败' })
  }
})

// ── GET /api/column — List published column articles ──
columnRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const { search, sort = 'newest', time = 'all', page = '1', limit = '12' } = req.query as Record<string, string>
    const params: unknown[] = ['column']

    let where = "AND c.content_type = $1 AND (c.status = 'published'"

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ` OR (c.status = 'hidden' AND c.author_id = $${params.length})`
    }
    where += ')'

    if (search) {
      params.push(`%${search}%`)
      where += ` AND (c.title ILIKE $${params.length} OR c.extra->>'source_question' ILIKE $${params.length})`
    }

    if (req.user?.userId) {
      params.push(req.user.userId)
      where += ' ' + blockMuteFilter(params.length)
    }

    const offset = (parseInt(page) - 1) * parseInt(limit)
    const countParams = [...params]
    const dataParams = [...params, parseInt(limit), offset]

    const [{ rows: [{ count }] }, { rows }] = await Promise.all([
      pool.query(
        `SELECT COUNT(*) FROM contents c WHERE 1=1 ${where} ${timeFilter(time)}`,
        countParams
      ),
      pool.query(
        `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
         FROM contents c JOIN users u ON c.author_id = u.id
         WHERE 1=1 ${where} ${timeFilter(time)} ${sortClause(sort)}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        dataParams
      ),
    ])

    res.json({ items: rows, total: Number(count), page: parseInt(page), limit: parseInt(limit) })
  } catch (err) {
    console.error('GET /api/column error:', err)
    res.status(500).json({ error: '获取专栏列表失败' })
  }
})

// ── GET /api/column/drafts — List drafts for admin review ──
columnRouter.get('/drafts', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { rows } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.content_type = 'column' AND c.status = 'pending'
       ORDER BY c.created_at DESC`
    )

    res.json(rows)
  } catch (err) {
    console.error('GET /api/column/drafts error:', err)
    res.status(500).json({ error: '获取草稿列表失败' })
  }
})

// ── GET /api/column/:id — Get column article detail ──
columnRouter.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(
      `SELECT ${ITEM_SELECT}, ${AUTHOR_SELECT} AS author
       FROM contents c JOIN users u ON c.author_id = u.id
       WHERE c.id = $1 AND c.content_type = 'column'`,
      [id]
    )
    if (rows.length === 0) { res.status(404).json({ error: '未找到' }); return }

    const item = rows[0]
    if (item.status === 'deleted') { res.status(404).json({ error: '未找到' }); return }
    if (item.status === 'hidden' || item.status === 'pending') {
      const isAuthor = req.user?.userId === item.author?.id
      const isAdmin = req.user?.role === 'admin'
      if (!isAuthor && !isAdmin) { res.status(404).json({ error: '未找到' }); return }
    }

    pool.query('UPDATE contents SET views_count = views_count + 1 WHERE id = $1', [id]).catch(() => {})

    res.json(item)
  } catch (err) {
    console.error('GET /api/column/:id error:', err)
    res.status(500).json({ error: '获取专栏详情失败' })
  }
})

// ── POST /api/column/:id/review — Admin approve/reject draft ──
columnRouter.post('/:id/review', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    const { id } = req.params
    const { action, reason } = req.body // action: 'approve' | 'reject'

    if (!['approve', 'reject'].includes(action)) {
      res.status(400).json({ error: 'action 必须为 approve 或 reject' })
      return
    }

    const { rows: [content] } = await pool.query(
      "SELECT id, status FROM contents WHERE id = $1 AND content_type = 'column'",
      [id]
    )
    if (!content) { res.status(404).json({ error: '未找到该内容' }); return }

    if (action === 'approve') {
      await pool.query(
        "UPDATE contents SET status = 'published', published_at = NOW(), updated_at = NOW() WHERE id = $1",
        [id]
      )

      // Auto-index for RAG (fire-and-forget)
      import('../services/knowledgeSync/indexer.js').then(({ indexContent }) => {
        indexContent(id).catch(err => console.error('Column auto-index failed:', err))
      }).catch(() => {})

      res.json({ ok: true, status: 'published', message: '文章已发布' })
    } else {
      await pool.query(
        "UPDATE contents SET status = 'withdrawn', extra = extra || $2::jsonb, updated_at = NOW() WHERE id = $1",
        [id, JSON.stringify({ reject_reason: reason || '管理员驳回' })]
      )
      res.json({ ok: true, status: 'withdrawn', message: '已驳回' })
    }
  } catch (err) {
    console.error('POST /api/column/:id/review error:', err)
    res.status(500).json({ error: '审核操作失败' })
  }
})

// ── POST /api/column/:id/like — Toggle like ──
columnRouter.post('/:id/like', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(ATOMIC_LIKE_TOGGLE, [req.user!.userId, id])
    const delta = rows[0]?.delta ?? 0
    res.json({ ok: true, liked: delta === 1 })
  } catch (err) {
    console.error('POST /api/column/:id/like error:', err)
    res.status(500).json({ error: '点赞失败' })
  }
})

// ── POST /api/column/:id/bookmark — Toggle bookmark ──
columnRouter.post('/:id/bookmark', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(ATOMIC_BOOKMARK_TOGGLE, [req.user!.userId, id])
    const delta = rows[0]?.delta ?? 0
    res.json({ ok: true, bookmarked: delta === 1 })
  } catch (err) {
    console.error('POST /api/column/:id/bookmark error:', err)
    res.status(500).json({ error: '收藏失败' })
  }
})

// ── GET /api/column/:id/comments — Get comments ──
columnRouter.get('/:id/comments', async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(COMMENT_QUERY, [id])
    res.json(rows)
  } catch (err) {
    console.error('GET /api/column/:id/comments error:', err)
    res.status(500).json({ error: '获取评论失败' })
  }
})

// ── POST /api/column/:id/comments — Create comment ──
columnRouter.post('/:id/comments', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const { content } = req.body
    const comment = await createComment(id, content, req.user!.userId, 'column')
    res.json(comment)
  } catch (err: any) {
    if (err.statusCode === 422) {
      res.status(422).json({ error: err.message })
      return
    }
    console.error('POST /api/column/:id/comments error:', err)
    res.status(500).json({ error: '评论失败' })
  }
})
```

- [ ] **Step 2: 验证编译**

Run:
```bash
cd server && npx tsc --noEmit src/routes/column.ts
```

Expected: 无类型错误

- [ ] **Step 3: Commit**

```bash
git add server/src/routes/column.ts
git commit -m "feat: add column API routes (generate, list, detail, review)"
```

---

### Task 5: 注册专栏路由到 app.ts

**Files:**
- Modify: `server/src/app.ts`

- [ ] **Step 1: 在 app.ts 中添加 column 路由导入和注册**

Find the import section around line 31, after the `aiRouter` import:

```typescript
import { aiRouter } from './routes/ai.js'
```

Add after:

```typescript
import { columnRouter } from './routes/column.js'
```

Find the route registration section around line 88, after `app.use('/api/ai', aiRouter)`:

```typescript
app.use('/api/ai', aiRouter)
```

Add after:

```typescript
app.use('/api/column', columnRouter)
```

- [ ] **Step 2: 验证服务器启动**

Run:
```bash
cd server && npx tsx src/index.ts &
sleep 3
curl http://localhost:3001/api/column
kill %1
```

Expected: `{"items":[],"total":0,"page":1,"limit":12}`（空列表）

- [ ] **Step 3: Commit**

```bash
git add server/src/app.ts
git commit -m "feat: register /api/column routes in app"
```

---

### Task 6: 前端类型定义

**Files:**
- Modify: `src/types/content.ts`

- [ ] **Step 1: 在 content.ts 末尾添加 ColumnArticle 类型（在 AiModule 相关代码之后）**

```typescript
// ========== Column ==========
export interface ColumnArticle {
  id: string
  status?: ContentStatus
  title: string
  summary: string
  content: string
  tags: string[]
  author: User
  sourceQuestion?: string
  hotScore?: number
  outline?: { title: string; chapters: Array<{ heading: string; keyPoints: string[] }> }
  citations?: Array<{ text: string; source: string }>
  aiPipelineVersion?: string
  likesCount: number
  commentsCount: number
  bookmarksCount: number
  viewsCount: number
  hotness: number
  featured: boolean
  createdAt: string
  updatedAt: string
  publishedAt?: string
}

/** Pipeline stage status for admin UI */
export interface PipelineStage {
  stage: number
  name: string
  status: 'pending' | 'running' | 'done' | 'error'
  output?: string
  error?: string
}
```

- [ ] **Step 2: 验证编译**

Run:
```bash
cd d:/jiajiao && npx tsc --noEmit
```

Expected: 无新增类型错误

- [ ] **Step 3: Commit**

```bash
git add src/types/content.ts
git commit -m "feat: add ColumnArticle and PipelineStage types"
```

---

### Task 7: 专栏 Zustand Store

**Files:**
- Create: `src/store/columnStore.ts`

- [ ] **Step 1: 创建 columnStore.ts**

```typescript
import { create } from 'zustand'
import type { ColumnArticle } from '@/types'

interface ColumnState {
  items: ColumnArticle[]
  currentItem: ColumnArticle | null
  loading: boolean
  error: string | null
  setItems: (items: ColumnArticle[]) => void
  setCurrentItem: (item: ColumnArticle | null) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  addItem: (item: ColumnArticle) => void
}

export const useColumnStore = create<ColumnState>((set) => ({
  items: [],
  currentItem: null,
  loading: false,
  error: null,
  setItems: (items) => set({ items }),
  setCurrentItem: (item) => set({ currentItem: item }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  addItem: (item) => set((s) => ({ items: [item, ...s.items] })),
}))
```

- [ ] **Step 2: 验证编译**

Run:
```bash
cd d:/jiajiao && npx tsc --noEmit
```

Expected: 无新增类型错误

- [ ] **Step 3: Commit**

```bash
git add src/store/columnStore.ts
git commit -m "feat: add column Zustand store"
```

---

### Task 8: 专栏公开列表页 ColumnPage

**Files:**
- Create: `src/pages/ColumnPage.tsx`

- [ ] **Step 1: 创建 ColumnPage.tsx**

```typescript
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SORT_OPTIONS, TIME_FILTERS, type ColumnArticle } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { AuthorLine, StatsLine, ListItemCard, SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { useContentList } from '@/hooks/useContentList'
import { Search, BookOpen } from 'lucide-react'
import { BrushRevealHeading } from '@/animations'

export function ColumnPage() {
  const { user } = useAuthStore()
  const { items, loading, error, search, setSearch, sort, setSort, time, setTime } = useContentList<ColumnArticle>({ baseUrl: '/api/column' })

  return (
    <div>
      <div className="mb-6">
        <BrushRevealHeading as="h1" className="text-3xl font-bold font-heading flex items-center gap-2">
          <span className="ink-seal text-sm px-2 py-0.5">专</span>
          专栏
        </BrushRevealHeading>
        <p className="text-sm text-muted-foreground mt-1 ml-9">
          AI 辅助生成的高质量学习解答，经人工审核后发布
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="搜索专栏文章..."
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            className="pl-9 bg-card/95 backdrop-blur-sm border border-border/50"
          />
        </div>
        <div className="flex gap-2">
          <Select value={sort} onValueChange={(v: string | null) => setSort(v ?? 'newest')}>
            <SelectTrigger size="sm" className="bg-card/90 backdrop-blur-sm border border-border/40 gap-1 text-xs h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={time} onValueChange={(v: string | null) => setTime(v ?? 'all')}>
            <SelectTrigger size="sm" className="bg-card/90 backdrop-blur-sm border border-border/40 gap-1 text-xs h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIME_FILTERS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : error ? (
        <ErrorRetry message={error} onRetry={() => window.location.reload()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-12 h-12" />}
          title="暂无专栏文章"
          description="管理员正在准备精彩内容，敬请期待"
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map(item => (
            <Link key={item.id} to={`/column/${item.id}`}>
              <ListItemCard className="h-full hover:border-primary/30 transition-colors cursor-pointer">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg line-clamp-2">{item.title}</CardTitle>
                    {item.hotScore != null && (
                      <Badge variant="secondary" className="shrink-0 text-xs">
                        🔥 {item.hotScore}
                      </Badge>
                    )}
                  </div>
                  {item.sourceQuestion && (
                    <CardDescription className="line-clamp-2 text-xs italic">
                      原问题：{item.sourceQuestion}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <AuthorLine author={item.author} />
                    <StatsLine
                      likes={item.likesCount}
                      comments={item.commentsCount}
                      views={item.viewsCount}
                    />
                  </div>
                </CardContent>
              </ListItemCard>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: 验证编译**

Run:
```bash
cd d:/jiajiao && npx tsc --noEmit
```

Expected: 无新增类型错误

- [ ] **Step 3: Commit**

```bash
git add src/pages/ColumnPage.tsx
git commit -m "feat: add /column public list page"
```

---

### Task 9: 专栏公开详情页 ColumnDetailPage

**Files:**
- Create: `src/pages/ColumnDetailPage.tsx`

- [ ] **Step 1: 创建 ColumnDetailPage.tsx**

```typescript
import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuthStore } from '@/store/authStore'
import type { ColumnArticle, Comment as CommentType } from '@/types'
import { STATUS_LABELS, STATUS_COLORS } from '@/types'
import { SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { BookOpen, Heart, Bookmark, MessageCircle, Eye, ArrowLeft, Send } from 'lucide-react'

export function ColumnDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuthStore()
  const [article, setArticle] = useState<ColumnArticle | null>(null)
  const [comments, setComments] = useState<CommentType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [commentText, setCommentText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [liked, setLiked] = useState(false)
  const [bookmarked, setBookmarked] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    Promise.all([
      fetch(`/api/column/${id}`).then(r => {
        if (!r.ok) throw new Error(r.status === 404 ? '文章不存在' : '加载失败')
        return r.json()
      }),
      fetch(`/api/column/${id}/comments`).then(r => r.json()),
    ])
      .then(([articleData, commentsData]) => {
        setArticle(articleData)
        setComments(commentsData)
      })
      .catch(err => {
        console.error('ColumnDetailPage:', err)
        setError(err.message)
      })
      .finally(() => setLoading(false))
  }, [id])

  const handleLike = async () => {
    if (!user) return
    const r = await fetch(`/api/column/${id}/like`, { method: 'POST' })
    if (r.ok) {
      const { liked: newLiked } = await r.json()
      setLiked(newLiked)
      setArticle(prev => prev ? { ...prev, likesCount: prev.likesCount + (newLiked ? 1 : -1) } : null)
    }
  }

  const handleBookmark = async () => {
    if (!user) return
    const r = await fetch(`/api/column/${id}/bookmark`, { method: 'POST' })
    if (r.ok) {
      const { bookmarked: newBookmarked } = await r.json()
      setBookmarked(newBookmarked)
    }
  }

  const handleComment = async () => {
    if (!commentText.trim() || !user) return
    setSubmitting(true)
    try {
      const r = await fetch(`/api/column/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: commentText }),
      })
      if (!r.ok) throw new Error('评论失败')
      const newComment = await r.json()
      setComments(prev => [...prev, newComment])
      setCommentText('')
    } catch (err) {
      console.error('Comment failed:', err)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <SkeletonCard />
  if (error) return <ErrorRetry message={error} onRetry={() => window.location.reload()} />
  if (!article) return <EmptyState icon={<BookOpen className="w-12 h-12" />} title="文章不存在" />

  const outline = article.outline
  const authorLabel = article.status === 'pending'
    ? STATUS_LABELS[article.status]
    : ''

  return (
    <div className="max-w-3xl mx-auto">
      {/* Back link */}
      <Link to="/column" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowLeft className="w-4 h-4" />
        返回专栏列表
      </Link>

      {/* Article header */}
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline" className="text-xs">专栏</Badge>
            {article.status !== 'published' && (
              <Badge className={`text-xs ${STATUS_COLORS[article.status || 'pending']}`}>
                {STATUS_LABELS[article.status || 'pending']}
              </Badge>
            )}
            {article.hotScore != null && (
              <Badge variant="secondary" className="text-xs">🔥 {article.hotScore}</Badge>
            )}
          </div>
          <h1 className="text-2xl font-bold font-heading">{article.title}</h1>
          {article.sourceQuestion && (
            <p className="text-sm text-muted-foreground mt-2 italic">
              📝 原问题：{article.sourceQuestion}
            </p>
          )}
          <div className="flex items-center gap-3 mt-3">
            <Avatar className="h-8 w-8">
              <AvatarImage src={article.author?.avatar} />
              <AvatarFallback>{article.author?.username?.[0]}</AvatarFallback>
            </Avatar>
            <div className="text-sm">
              <span className="font-medium">{article.author?.username}</span>
              <span className="text-muted-foreground ml-2">
                {new Date(article.publishedAt || article.createdAt).toLocaleDateString('zh-CN')}
              </span>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Article content */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div
            className="prose prose-neutral dark:prose-invert max-w-none"
            dangerouslySetInnerHTML={{ __html: formatContent(article.content) }}
          />
          {article.aiPipelineVersion && (
            <p className="text-xs text-muted-foreground mt-8 pt-4 border-t">
              🤖 本文由 AI 辅助生成（流水线 v{article.aiPipelineVersion}），经人工审核后发布
            </p>
          )}
        </CardContent>
      </Card>

      {/* Action bar */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="sm" onClick={handleLike} className={liked ? 'text-red-500' : ''}>
          <Heart className={`w-4 h-4 mr-1 ${liked ? 'fill-current' : ''}`} />
          {article.likesCount}
        </Button>
        <Button variant="ghost" size="sm" onClick={handleBookmark} className={bookmarked ? 'text-yellow-500' : ''}>
          <Bookmark className={`w-4 h-4 mr-1 ${bookmarked ? 'fill-current' : ''}`} />
          收藏
        </Button>
        <span className="text-sm text-muted-foreground">
          <MessageCircle className="w-4 h-4 inline mr-1" />
          {article.commentsCount} 评论
        </span>
        <span className="text-sm text-muted-foreground">
          <Eye className="w-4 h-4 inline mr-1" />
          {article.viewsCount} 阅读
        </span>
      </div>

      {/* Outline (if available) */}
      {outline?.chapters?.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <h3 className="font-semibold">📋 本文提纲</h3>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal list-inside space-y-1">
              {outline.chapters.map((ch, i) => (
                <li key={i} className="text-sm">
                  <span className="font-medium">{ch.heading}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      {/* Comments section */}
      <Card>
        <CardHeader>
          <h3 className="font-semibold">评论 ({comments.length})</h3>
        </CardHeader>
        <CardContent className="space-y-4">
          {user ? (
            <div className="flex gap-3">
              <Textarea
                placeholder="写下你的想法..."
                value={commentText}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setCommentText(e.target.value)}
                className="flex-1 min-h-[80px]"
              />
              <Button
                size="sm"
                onClick={handleComment}
                disabled={!commentText.trim() || submitting}
                className="shrink-0"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              <Link to="/login" className="text-primary hover:underline">登录</Link>后即可评论
            </p>
          )}

          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">暂无评论，来抢沙发吧</p>
          ) : (
            comments.map(c => (
              <div key={c.id} className="flex gap-3 pt-4 border-t">
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarImage src={c.author?.avatar} />
                  <AvatarFallback>{c.author?.username?.[0]}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{c.author?.username}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(c.createdAt).toLocaleDateString('zh-CN')}
                    </span>
                  </div>
                  <p className="text-sm mt-1">{c.content}</p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/** Convert newlines to paragraphs for basic Markdown-like rendering */
function formatContent(content: string): string {
  if (!content) return ''
  return content
    .split('\n\n')
    .map(p => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
    .join('')
}
```

- [ ] **Step 2: 验证编译**

Run:
```bash
cd d:/jiajiao && npx tsc --noEmit
```

Expected: 无新增类型错误

- [ ] **Step 3: Commit**

```bash
git add src/pages/ColumnDetailPage.tsx
git commit -m "feat: add /column/:id public detail page"
```

---

### Task 10: 管理后台专栏管理页 ColumnManagePage

**Files:**
- Create: `src/pages/admin/ColumnManagePage.tsx`

- [ ] **Step 1: 创建 ColumnManagePage.tsx**

```typescript
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useAuthStore } from '@/store/authStore'
import type { ColumnArticle, PipelineStage } from '@/types'
import { STATUS_LABELS, STATUS_COLORS } from '@/types'
import { SkeletonCard, EmptyState, ErrorRetry, AuthorLine, StatsLine } from '@/components/common'
import { Plus, Check, X, RefreshCw, BookOpen, ExternalLink } from 'lucide-react'

export function ColumnManagePage() {
  const { user } = useAuthStore()
  const [drafts, setDrafts] = useState<ColumnArticle[]>([])
  const [published, setPublished] = useState<ColumnArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Pipeline trigger state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [adminNote, setAdminNote] = useState('')
  const [generating, setGenerating] = useState(false)
  const [generateResult, setGenerateResult] = useState<{ contentId?: string; message?: string } | null>(null)

  // Track pipeline stages
  const [stages, setStages] = useState<PipelineStage[]>([])

  const fetchData = () => {
    setLoading(true)
    setError(null)
    Promise.all([
      fetch('/api/column/drafts').then(r => r.ok ? r.json() : Promise.reject(r.statusText)),
      fetch('/api/column?sort=newest&limit=20').then(r => r.ok ? r.json() : Promise.reject(r.statusText)),
    ])
      .then(([draftsData, publishedData]) => {
        setDrafts(draftsData)
        setPublished(publishedData.items || [])
      })
      .catch(err => {
        console.error('ColumnManagePage:', err)
        setError('加载失败')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchData() }, [])

  const handleGenerate = async () => {
    if (!question.trim()) return
    setGenerating(true)
    setGenerateResult(null)
    try {
      const r = await fetch('/api/column/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), adminNote: adminNote.trim() || undefined }),
      })
      const result = await r.json()
      if (r.ok) {
        setGenerateResult(result)
        setQuestion('')
        setAdminNote('')
        setTimeout(() => {
          setDialogOpen(false)
          setGenerateResult(null)
          fetchData()
        }, 2000)
      } else {
        setGenerateResult({ message: result.error || '生成失败' })
      }
    } catch (err: any) {
      setGenerateResult({ message: err.message || '请求失败' })
    } finally {
      setGenerating(false)
    }
  }

  const handleReview = async (id: string, action: 'approve' | 'reject') => {
    const reason = action === 'reject' ? prompt('驳回原因（可选）：') : undefined
    try {
      const r = await fetch(`/api/column/${id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason }),
      })
      if (r.ok) {
        fetchData()
      } else {
        const err = await r.json()
        alert(err.error || '操作失败')
      }
    } catch (err: any) {
      alert(err.message || '操作失败')
    }
  }

  if (user?.role !== 'admin') {
    return <EmptyState icon={<BookOpen className="w-12 h-12" />} title="需要管理员权限" description="此页面仅管理员可访问" />
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold font-heading">专栏管理</h1>
          <p className="text-sm text-muted-foreground mt-1">触发 AI 生成、审核草稿、管理已发布文章</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              输入问题生成文章
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>输入学生问题，触发 AI 生成</DialogTitle>
              <DialogDescription>
                AI 将执行 4 阶段流水线：深度搜索 → 提纲生成 → 正文撰写 → 润色打磨
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <label className="text-sm font-medium mb-1 block">学生问题 *</label>
                <Textarea
                  placeholder="例如：高中数学的函数概念应该怎么理解？有没有通俗易懂的讲解方式？"
                  value={question}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setQuestion(e.target.value)}
                  className="min-h-[100px]"
                  disabled={generating}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">补充说明（可选）</label>
                <Input
                  placeholder="例如：目标读者是高一学生，需要侧重基础概念"
                  value={adminNote}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAdminNote(e.target.value)}
                  disabled={generating}
                />
              </div>

              {generateResult && (
                <div className={`p-3 rounded text-sm ${generateResult.contentId ? 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300' : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'}`}>
                  {generateResult.contentId
                    ? `✅ 生成任务已触发！文章 ID: ${generateResult.contentId.slice(0, 8)}... 请等待 2-3 分钟后刷新查看。`
                    : `❌ ${generateResult.message}`}
                </div>
              )}

              <Button
                onClick={handleGenerate}
                disabled={!question.trim() || generating}
                className="w-full gap-2"
              >
                {generating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    正在提交...
                  </>
                ) : (
                  <>
                    <BookOpen className="w-4 h-4" />
                    开始 AI 生成
                  </>
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : error ? (
        <ErrorRetry message={error} onRetry={fetchData} />
      ) : (
        <div className="space-y-8">
          {/* Drafts awaiting review */}
          <section>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-chart-2" />
              待审核草稿 ({drafts.length})
            </h2>
            {drafts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">暂无待审核草稿</p>
            ) : (
              <div className="space-y-3">
                {drafts.map(draft => (
                  <Card key={draft.id} className="hover:border-primary/20 transition-colors">
                    <CardContent className="flex items-center justify-between py-4">
                      <div className="flex-1 min-w-0 mr-4">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-medium truncate">{draft.title}</h3>
                          <Badge className={STATUS_COLORS[draft.status || 'pending']}>
                            {STATUS_LABELS[draft.status || 'pending']}
                          </Badge>
                        </div>
                        {draft.sourceQuestion && (
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            原问题：{draft.sourceQuestion}
                          </p>
                        )}
                        <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                          <AuthorLine author={draft.author} />
                          <span>{new Date(draft.createdAt).toLocaleDateString('zh-CN')}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Link to={`/column/${draft.id}`} target="_blank">
                          <Button variant="outline" size="sm" className="gap-1">
                            <ExternalLink className="w-3 h-3" />
                            预览
                          </Button>
                        </Link>
                        <Button
                          variant="default"
                          size="sm"
                          className="gap-1 bg-green-600 hover:bg-green-700"
                          onClick={() => handleReview(draft.id, 'approve')}
                        >
                          <Check className="w-3 h-3" />
                          发布
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          className="gap-1"
                          onClick={() => handleReview(draft.id, 'reject')}
                        >
                          <X className="w-3 h-3" />
                          驳回
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Published articles */}
          <section>
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-chart-3" />
              已发布文章 ({published.length})
            </h2>
            {published.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">暂无已发布文章</p>
            ) : (
              <div className="space-y-3">
                {published.map(item => (
                  <Card key={item.id} className="hover:border-primary/20 transition-colors">
                    <CardContent className="flex items-center justify-between py-4">
                      <div className="flex-1 min-w-0 mr-4">
                        <h3 className="font-medium truncate">{item.title}</h3>
                        {item.sourceQuestion && (
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            原问题：{item.sourceQuestion}
                          </p>
                        )}
                        <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                          <StatsLine
                            likes={item.likesCount}
                            comments={item.commentsCount}
                            views={item.viewsCount}
                          />
                          <span>{new Date(item.publishedAt || item.createdAt).toLocaleDateString('zh-CN')}</span>
                        </div>
                      </div>
                      <Link to={`/column/${item.id}`} target="_blank">
                        <Button variant="outline" size="sm" className="gap-1">
                          <ExternalLink className="w-3 h-3" />
                          查看
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: 验证编译**

Run:
```bash
cd d:/jiajiao && npx tsc --noEmit
```

Expected: 无新增类型错误

- [ ] **Step 3: Commit**

```bash
git add src/pages/admin/ColumnManagePage.tsx
git commit -m "feat: add /admin/column management page"
```

---

### Task 11: 注册前端路由

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: 在 App.tsx 中添加路由导入和注册**

Find the imports section, add after `import { FriendsPage } from '@/pages/FriendsPage'`:

```typescript
import { ColumnPage } from '@/pages/ColumnPage'
import { ColumnDetailPage } from '@/pages/ColumnDetailPage'
```

Find the admin imports section, add after `import { AnnouncementsPage } from '@/pages/admin/AnnouncementsPage'`:

```typescript
import { ColumnManagePage } from '@/pages/admin/ColumnManagePage'
```

Add public routes after the friends route (around line 61):

```typescript
<Route path="/column" element={<PageErrorBoundary><ColumnPage /></PageErrorBoundary>} />
<Route path="/column/:id" element={<PageErrorBoundary><ColumnDetailPage /></PageErrorBoundary>} />
```

Add admin route inside the AdminProtectedLayout (around line 75):

```typescript
<Route path="column" element={<PageErrorBoundary><ColumnManagePage /></PageErrorBoundary>} />
```

- [ ] **Step 2: 验证编译和页面渲染**

Run:
```bash
cd d:/jiajiao && npx tsc --noEmit
```

Expected: 无类型错误

Check that the dev server compiles the new routes:
```bash
# Browse to http://localhost:5174/column and http://localhost:5174/admin/column
```

Expected: 页面可渲染（列表为空或有数据）

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx
git commit -m "feat: register /column and /admin/column routes"
```

---

### Task 12: 端到端验证

- [ ] **Step 1: 启动完整服务**

```bash
cd d:/jiajiao
npm run dev:full
```

- [ ] **Step 2: 测试后端 API**

```bash
# Test public list (should return empty list)
curl http://localhost:3001/api/column

# Test with admin token — trigger generation
TOKEN=$(curl -s -X POST http://localhost:3001/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"login":"admin","password":"admin123"}' | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).token))")

# Trigger AI generation (requires Ollama running)
curl -X POST http://localhost:3001/api/column/generate \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"question":"高中数学的函数概念应该怎么理解？"}'

# List drafts
curl http://localhost:3001/api/column/drafts \
  -H "Authorization: Bearer $TOKEN"
```

Expected: 
- GET /api/column 返回空列表或已发布文章
- POST /api/column/generate 返回 `{ contentId, message }`
- GET /api/column/drafts 返回待审核草稿列表

- [ ] **Step 3: 测试前端页面**

1. 访问 `http://localhost:5174/column` — 应显示专栏列表页（含搜索、排序）
2. 访问 `http://localhost:5174/admin/column` — 应显示管理后台（需管理员登录）
3. 管理员登录后，在管理后台输入问题，点击"开始AI生成"
4. 等待 2-3 分钟（依赖本地 Ollama 速度），刷新页面
5. 对生成的草稿点击"发布"
6. 访问 `http://localhost:5174/column` — 应看到已发布的文章
7. 点击文章进入详情页，测试点赞、评论功能

- [ ] **Step 4: 验证知识库自动同步**

```bash
# 发布后检查 knowledge_chunks 表
node -e "
const { pool } = require('./server/src/db/pool.js');
pool.query(\"SELECT COUNT(*) FROM knowledge_chunks WHERE metadata->>'module' = 'column'\")
  .then(r => console.log('Column chunks:', r.rows[0].count))
  .finally(() => pool.end());
"
```

Expected: `Column chunks: > 0`（文章发布后自动索引）

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: V1 column system — full pipeline from question to published article"
```

---

## 文件依赖关系

```
Task 1 (DB migration) ──┐
                         ├──> Task 3 (pipeline) ──> Task 4 (routes) ──> Task 5 (app.ts)
Task 2 (prompts) ───────┘
                                                      │
Task 6 (types) ──> Task 7 (store) ──> Task 8 (ColumnPage) ──┐
                         └──> Task 9 (ColumnDetailPage) ──────┼──> Task 11 (App.tsx routes)
                         Task 10 (ColumnManagePage) ──────────┘
                                                                      │
                                                              Task 12 (E2E verify)
```

Tasks 1-2 可并行。Task 6 可与其他后端任务并行。

## 关键模式复用

| 模式 | 参考文件 |
|------|---------|
| 路由写法（参数化 SQL + async handler） | `server/src/routes/knowledge.ts` |
| 服务函数导出 | `server/src/services/contentService.ts` |
| contentService 异步索引触发 | `server/src/services/contentService.ts:116-119` |
| LLMProvider 接口调用 | `server/src/services/ai/ragEngine.ts:30-62` |
| 页面三态渲染（loading/error/empty） | `src/pages/CommunityPage.tsx` |
| useContentList hook | `src/hooks/useContentList.ts` |
| Zustand store | `src/store/knowledgeStore.ts` |
| 共享组件 | SkeletonCard, EmptyState, ErrorRetry, AuthorLine, StatsLine |
| 动画组件 | BrushRevealHeading |

## 后续迭代预告（V2-V4，不在本计划范围内）

| 迭代 | 内容 |
|------|------|
| V2 | 爬取调度 + RSS + 搜索 API + QQ 频道采集 + 蒸馏引擎（去重/聚类/热度打分） |
| V3 | 知识库同步 + 文章内嵌 AI 问答（column/:id 页面嵌入 RAG 问答组件） |
| V4 | 配图生成 + 多平台分发预留 |
