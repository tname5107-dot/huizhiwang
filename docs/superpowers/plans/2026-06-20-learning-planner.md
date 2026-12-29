# AI 学习规划向导 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 实现完整的 AI 学习规划向导——4 步向导（表单→诊断对话→诊断确认→计划展示），含 10 个 API 端点、18 个新文件。

**Architecture:** 独立子系统 `/learning-planner`，新建 `learning_plans` + `planner_diagnosis_sessions` 两张表。诊断端点和计划生成端点分别调用 LLM（四层追问法 + 计划生成），后端用 Zod 验证输入。前端用 Zustand store 管理状态（拆分为 diagnosis/plan/wizard 三域）。

**Tech Stack:** Express 4 + TypeScript 5.5 + Zod + PostgreSQL (Neon) + Vite 8 + React 19 + Zustand + React Router 7 + Tailwind CSS 4 + MSW

---

## File Structure

| 文件 | 类型 | 职责 |
|------|------|------|
| `src/types/content.ts` | 修改 | 新增 Planner 相关类型（Profile, DiagnosisMessage, DiagnosisReport, LearningPlan 等） |
| `server/sql/033_learning_plans.sql` | 新建 | 数据库迁移 |
| `server/src/validators/planner.ts` | 新建 | Zod 输入验证 schema |
| `server/src/services/ai/plannerService.ts` | 新建 | 诊断对话 + 计划生成 + 知识图谱查询 |
| `server/src/routes/planner.ts` | 新建 | 10 个 API 端点 + Rate Limiting |
| `server/src/app.ts` | 修改 | 注册 `/api/planner` 路由 |
| `server/src/__tests__/planner.test.ts` | 新建 | 后端集成测试 |
| `src/mocks/data.ts` | 修改 | 新增 mockPlans 和 mockDiagnosisSessions 数据 |
| `src/mocks/handlers/planner.ts` | 新建 | 10 个端点的 MSW handler |
| `src/mocks/handlers/index.ts` | 修改 | 注册 planner handlers |
| `src/store/plannerStore.ts` | 新建 | Zustand store（diagnosis/plan/wizard 三域） |
| `src/components/planner/PlannerWizard.tsx` | 新建 | 4 步向导容器 + 进度条 |
| `src/components/planner/ProfileForm.tsx` | 新建 | Step 1: 基本信息表单 |
| `src/components/planner/DiagnosisChat.tsx` | 新建 | Step 2: AI 诊断对话 |
| `src/components/planner/DiagnosisSummary.tsx` | 新建 | Step 3: 诊断确认卡片 |
| `src/components/planner/PlanView.tsx` | 新建 | Step 4: 计划展示容器 |
| `src/components/planner/KnowledgeRouteTab.tsx` | 新建 | 知识路线图 Tab |
| `src/components/planner/WeeklyPlanTab.tsx` | 新建 | 周计划 Tab |
| `src/components/planner/ResourcesTab.tsx` | 新建 | 资源推荐 Tab |
| `src/components/planner/PlanCard.tsx` | 新建 | 计划列表卡片 |
| `src/pages/LearningPlannerPage.tsx` | 新建 | 入口页面（列表或空状态） |
| `src/App.tsx` | 修改 | 注册 `/learning-planner` 路由 |
| `src/components/layout/Header.tsx` | 修改 | 添加学习规划导航链接 |

---

### Task 1: TypeScript Types

**Files:**
- Modify: `src/types/content.ts` (追加 Planner 类型)

- [ ] **Step 1: Add Planner types to content.ts**

在 `src/types/content.ts` 末尾追加：

```typescript
// ============ AI 学习规划向导类型 ============

/** 学生基本信息 */
export interface PlannerProfile {
  grade: string
  subject: string
  currentScore: { score: number; fullMark: number }
  targetScore: number
  textbookVersion: string
  availableTime?: string[]
  learningStyle?: string
}

/** 单条诊断消息 */
export interface DiagnosisMessage {
  role: 'ai' | 'user'
  content: string
  options?: string[]
  stage?: string
}

/** 诊断报告 */
export interface DiagnosisReport {
  surface: string
  rootCause: string
  keyObstacle: string
  weakPoints: string[]
  strengths: string[]
  planGoals: string[]
  estimatedWeeks: number
  suggestedTitle: string
  confidence: number
}

/** 知识路线图节点 */
export interface PlanNode {
  id: string
  label: string
  type: 'concept' | 'skill' | 'resource'
  description: string
  estimatedMinutes: number
  contentIds?: number[]
  path_node_id: string | null
}

/** 知识路线图边 */
export interface PlanEdge {
  source: string
  target: string
  relation: 'prerequisite' | 'related' | 'next'
}

/** 周任务 */
export interface WeeklyTask {
  day: string
  duration: number
  nodeId: string
  activity: string
}

/** 周计划 */
export interface WeeklyPlan {
  week: number
  theme: string
  tasks: WeeklyTask[]
}

/** 资源推荐 */
export interface PlanResource {
  contentId: number
  title: string
  contentType: string
  reason: string
}

/** 计划进度 */
export interface PlanProgress {
  completedNodes: string[]
  currentNode: string | null
  stuckNodes: string[]
}

/** 完整学习计划 */
export interface LearningPlan {
  id: string
  userId: string
  title: string
  subject: string
  grade: string
  textbookVersion?: string
  currentScore: { score: number; fullMark: number }
  targetScore: number
  availableTime: string[]
  learningStyle: string
  diagnosisReport: DiagnosisReport
  knowledgeRoute: { nodes: PlanNode[]; edges: PlanEdge[] }
  weeklyPlan: WeeklyPlan[]
  resources: PlanResource[]
  progress: PlanProgress
  progressHistory: { adjustedAt: string; snapshot: PlanProgress }[]
  status: 'draft' | 'active' | 'completed' | 'archived'
  createdAt: string
  updatedAt: string
}

/** 卡点建议 */
export interface StuckSuggestion {
  message: string
  adjustments: { nodeId?: string; action: string; detail: string }[]
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types/content.ts
git commit -m "feat: add Planner types (Profile, DiagnosisMessage, DiagnosisReport, LearningPlan, etc.)"
```

---

### Task 2: Database Migration

**Files:**
- Create: `server/sql/033_learning_plans.sql`

- [ ] **Step 1: Write migration SQL**

创建 `server/sql/033_learning_plans.sql`：

```sql
-- 033: 学习计划 + 诊断会话表
-- 依赖：users 表已存在

-- 更新时间触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 学习计划主表
CREATE TABLE IF NOT EXISTS learning_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(50) NOT NULL,
  grade VARCHAR(20) NOT NULL,
  textbook_version VARCHAR(100),
  current_score JSONB,
  target_score INTEGER,
  available_time JSONB,
  learning_style VARCHAR(20),
  diagnosis_report JSONB,
  plan_content JSONB,
  progress JSONB DEFAULT '{"completedNodes":[],"currentNode":null,"stuckNodes":[]}',
  progress_history JSONB DEFAULT '[]',
  status VARCHAR(20) DEFAULT 'draft',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_learning_plans_user ON learning_plans(user_id);
CREATE INDEX IF NOT EXISTS idx_learning_plans_status ON learning_plans(status);
CREATE INDEX IF NOT EXISTS idx_learning_plans_subject ON learning_plans(subject);
CREATE INDEX IF NOT EXISTS idx_learning_plans_diagnosis ON learning_plans USING GIN (diagnosis_report);
CREATE INDEX IF NOT EXISTS idx_learning_plans_content ON learning_plans USING GIN (plan_content);

CREATE TRIGGER update_learning_plans_updated_at
    BEFORE UPDATE ON learning_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 诊断会话表
CREATE TABLE IF NOT EXISTS planner_diagnosis_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES learning_plans(id) ON DELETE SET NULL,
  profile_snapshot JSONB,
  messages JSONB DEFAULT '[]',
  diagnosis_stage VARCHAR(10) DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_diag_sessions_user ON planner_diagnosis_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_diag_sessions_plan ON planner_diagnosis_sessions(plan_id);

CREATE TRIGGER update_diag_sessions_updated_at
    BEFORE UPDATE ON planner_diagnosis_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

- [ ] **Step 2: Apply migration**

```bash
cd d:/jiajiao && npx tsx server/src/db/migrate.ts
```

预期输出：Migration 033 applied successfully

- [ ] **Step 3: Verify tables exist**

```bash
cd d:/jiajiao && npx tsx -e "const {pool}=require('./server/src/db/pool');pool.query('SELECT table_name FROM information_schema.tables WHERE table_name IN (\'learning_plans\',\'planner_diagnosis_sessions\')').then(r=>{console.log(r.rows);pool.end()})"
```

预期输出：`[{table_name: 'learning_plans'}, {table_name: 'planner_diagnosis_sessions'}]`

- [ ] **Step 4: Commit**

```bash
git add server/sql/033_learning_plans.sql
git commit -m "feat: add learning_plans and planner_diagnosis_sessions tables (migration 033)"
```

---

### Task 3: Zod Validators

**Files:**
- Create: `server/src/validators/planner.ts`

- [ ] **Step 1: Write validators**

创建 `server/src/validators/planner.ts`：

```typescript
import { z } from 'zod';

export const profileSchema = z.object({
  grade: z.enum(['初一', '初二', '初三', '高一', '高二', '高三']),
  subject: z.string().min(1).max(50, '学科名称不能超过50个字符'),
  currentScore: z.object({
    score: z.number().min(0, '分数不能为负').max(150, '分数不能超过150'),
    fullMark: z.number().min(100, '满分不能低于100').max(150, '满分不能超过150'),
  }),
  targetScore: z.number().min(0).max(150),
  textbookVersion: z.string().max(100).default('不指定'),
  availableTime: z
    .array(z.enum(['weekday_morning', 'weekday_evening', 'weekend']))
    .optional(),
  learningStyle: z.enum(['视觉型', '听觉型', '读写型', '动觉型']).optional(),
});

export const answerSchema = z.object({
  sessionId: z.string().uuid('无效的会话ID'),
  answer: z.string().min(1, '回答不能为空').max(500, '回答不能超过500字'),
});

export const feedbackSchema = z.object({
  feedback: z.string().min(1, '反馈不能为空').max(1000, '反馈不能超过1000字'),
  preserveProgress: z.boolean().default(true),
});

export const progressSchema = z.object({
  completedNodes: z.array(z.string()),
  currentNode: z.string().optional(),
  stuckNodes: z.array(z.string()).optional(),
});

export const stuckSchema = z.object({
  nodeId: z.string().min(1),
  description: z.string().min(1).max(500),
});

export type PlannerProfile = z.infer<typeof profileSchema>;
```

- [ ] **Step 2: Commit**

```bash
git add server/src/validators/planner.ts
git commit -m "feat: add Zod validators for planner endpoints"
```

---

### Task 4: AI Planner Service

**Files:**
- Create: `server/src/services/ai/plannerService.ts`

- [ ] **Step 1: Write DIAGNOSIS_SYSTEM_PROMPT and plan generation prompt**

创建 `server/src/services/ai/plannerService.ts`：

```typescript
import { pool } from '../../db/pool.js';
import { getLLMProvider } from './llmProvider/factory.js';

// ============ System Prompts ============

const DIAGNOSIS_SYSTEM_PROMPT = `你是一位经验丰富的学习诊断专家。像一位耐心的导师，用"我们一起来找找看"的同盟式语气。

## 四层追问法（含刚性切换条件）

### 层级 1 — open（破题词）
- 目标：用一个开放但聚焦的问题引导学生说出具体困难
- 触发条件：当前是第一轮对话（无学生回复）
- 进入下一层的条件：学生的回答中提到了至少一个具体的知识模块

### 层级 2 — module（模块→知识点定位）
- 目标：将模糊的"我不会X"细化为具体子知识点
- 刚性规则：当学生提到的知识点可拆分为至少 2 个更细的子知识点时，必须停留在 module 层
- 进入下一层的条件：学生明确指出了具体子知识点（如"三角恒等变换""和差化积"）
- 如果学生连续 2 轮回答仍然模糊，引导后强制进入 ability 层

### 层级 3 — ability（知识点→能力漏洞）
- 目标：定位根本原因——概念不清？方法不会？计算薄弱？
- 刚性规则：只有当学生的回答中包含具体子知识点名称时，才能从 module 进入 ability
- 不要在此层跳转到习惯问题

### 层级 4 — habit（问题→场景与习惯）
- 目标：了解学习习惯和心态
- 提供 A/B/C 选项：A=上课懂做题废 B=综合题混乱 C=畏难情绪
- 只有当根本原因已明确时才能进入此层

## 进入 done 的判定
当能完整回答以下三问时，设 stage 为 "done"：
1. 学生卡在哪个具体知识点？（精确到章节级别）
2. 卡住的根本原因是什么？
3. 学生的学习场景是什么？

## 输出格式
只输出一个 JSON 对象，不要包含任何 Markdown 代码块标记，不要额外解释。

{
  "message": "AI追问内容（200字以内）",
  "stage": "open|module|ability|habit|done",
  "options": ["选项A", "选项B", "选项C"],
  "diagnosisSoFar": {
    "surface": "表面问题（不确定时填 null）",
    "rootCause": "深层原因（不确定时填 null）",
    "keyObstacle": "关键障碍（不确定时填 null）"
  }
}

## diagnosisSoFar 渐进填充规则
- open 阶段：三个字段均应为 null
- module 阶段：surface 可填，其余为 null
- ability 阶段：surface/rootCause 可填，keyObstacle 为 null
- habit 阶段：三字段均可填
- done 阶段：三字段必须填满

## 注意事项
- 永远不在第一轮给出超过一个问题
- 每次追问不超过 200 字
- 使用"我们"而非"你"
- 学生跳过时降低一层粒度继续问`;

const PLAN_GENERATION_SYSTEM_PROMPT = `你是一位经验丰富的学习规划师。根据诊断报告和用户画像，生成一份个性化的学习计划。

## 输出格式
只输出一个 JSON 对象，不要包含 Markdown 代码块标记。

{
  "title": "计划标题",
  "nodes": [
    {
      "id": "n1",
      "label": "知识节点名称",
      "type": "concept|skill|resource",
      "description": "简短描述",
      "estimatedMinutes": 45,
      "path_node_id": null
    }
  ],
  "edges": [
    { "source": "n1", "target": "n2", "relation": "prerequisite|related|next" }
  ],
  "weeklyTasks": [
    {
      "week": 1,
      "theme": "本周主题",
      "tasks": [
        { "day": "周一", "duration": 60, "nodeId": "n1", "activity": "具体活动描述" }
      ]
    }
  ],
  "resources": [
    { "contentId": 123, "title": "资源标题", "contentType": "knowledge", "reason": "推荐理由" }
  ]
}

## 约束条件
- 节点总数 5-15 个
- 每个节点 estimatedMinutes 在 30-480 之间
- 资源推荐最多 5 个
- 难度公式：百分比分数差距 × 8 = 建议单知识点分钟数
- 多个薄弱点时，按"基础性+紧迫性"排序，集中攻克前 2-3 个
- 总时间匹配用户可用时间 × 0.7`;

// ============ JSON Parsing ============

function parseLLMJson(raw: string): any {
  let cleaned = raw.trim();
  // Remove markdown code fences if present
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) cleaned = fenceMatch[1].trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON object found in LLM response');
  return JSON.parse(jsonMatch[0]);
}

async function callLLMWithRetry(systemPrompt: string, userPrompt: string, maxRetries = 3): Promise<any> {
  const llm = getLLMProvider();
  let lastError: Error | null = null;

  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await llm.chat(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        { temperature: 0.7, maxTokens: 4096 }
      );
      return parseLLMJson(response.content);
    } catch (err: any) {
      lastError = err;
      console.error(`LLM attempt ${i + 1}/${maxRetries} failed:`, err.message);
      if (i < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
      }
    }
  }
  throw lastError || new Error('LLM call failed after retries');
}

// ============ Diagnosis Service ============

export async function startDiagnosis(profile: any): Promise<{
  sessionId: string;
  message: string;
  stage: string;
  options: string[];
  diagnosisSoFar: any;
}> {
  const client = await pool.connect();
  try {
    // Check for existing session within 10 minutes
    const existing = await client.query(
      `SELECT id, messages, diagnosis_stage FROM planner_diagnosis_sessions
       WHERE user_id = $1
         AND profile_snapshot->>'subject' = $2
         AND diagnosis_stage != 'done'
         AND updated_at > now() - interval '10 minutes'
       ORDER BY updated_at DESC LIMIT 1`,
      [(profile as any).userId, profile.subject]
    );

    if (existing.rows.length > 0) {
      const session = existing.rows[0];
      const messages = session.messages as any[];
      const lastAiMsg = [...messages].reverse().find((m: any) => m.role === 'ai');
      return {
        sessionId: session.id,
        message: lastAiMsg?.content || '我们继续之前的诊断吧。',
        stage: session.diagnosis_stage,
        options: lastAiMsg?.options || [],
        diagnosisSoFar: lastAiMsg?.diagnosisSoFar || null,
      };
    }

    // New session
    const userPrompt = `学生信息：${profile.grade}，${profile.subject}，当前分数 ${profile.currentScore.score}/${profile.currentScore.fullMark}，目标 ${profile.targetScore} 分，教材版本 ${profile.textbookVersion || '未指定'}。
这是诊断的第一轮对话，请以 stage="open" 开始追问。`;

    const aiResponse = await callLLMWithRetry(DIAGNOSIS_SYSTEM_PROMPT, userPrompt);

    const result = await client.query(
      `INSERT INTO planner_diagnosis_sessions (user_id, profile_snapshot, messages, diagnosis_stage)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [
        (profile as any).userId,
        JSON.stringify(profile),
        JSON.stringify([{ role: 'ai', content: aiResponse.message, options: aiResponse.options, stage: aiResponse.stage, diagnosisSoFar: aiResponse.diagnosisSoFar }]),
        aiResponse.stage,
      ]
    );

    return {
      sessionId: result.rows[0].id,
      message: aiResponse.message,
      stage: aiResponse.stage,
      options: aiResponse.options || [],
      diagnosisSoFar: aiResponse.diagnosisSoFar || null,
    };
  } finally {
    client.release();
  }
}

export async function continueDiagnosis(sessionId: string, answer: string): Promise<{
  sessionId: string;
  message: string;
  stage: string;
  options: string[];
  diagnosisSoFar: any;
}> {
  const client = await pool.connect();
  try {
    const session = await client.query(
      `SELECT * FROM planner_diagnosis_sessions WHERE id = $1`,
      [sessionId]
    );
    if (session.rows.length === 0) throw new Error('Session not found');

    const s = session.rows[0];
    const messages: any[] = Array.isArray(s.messages) ? s.messages : [];

    // Check round limit
    const userRounds = messages.filter((m: any) => m.role === 'user').length;
    if (userRounds >= 8) {
      return summarizeDiagnosisInternal(client, sessionId, s, messages);
    }

    // Append user message
    messages.push({ role: 'user', content: answer });

    // Build conversation context for LLM
    const context = messages.map((m: any) =>
      m.role === 'ai'
        ? `AI: ${m.content}`
        : `学生: ${m.content}`
    ).join('\n');

    const userPrompt = `诊断历史：\n${context}\n\n当前诊断阶段：${s.diagnosis_stage}。请根据学生的回答，按四层追问法给出下一轮追问。如果信息充分，设为 stage="done"。`;

    const aiResponse = await callLLMWithRetry(DIAGNOSIS_SYSTEM_PROMPT, userPrompt);

    // Append AI message
    messages.push({
      role: 'ai',
      content: aiResponse.message,
      options: aiResponse.options,
      stage: aiResponse.stage,
      diagnosisSoFar: aiResponse.diagnosisSoFar,
    });

    await client.query(
      `UPDATE planner_diagnosis_sessions SET messages = $1, diagnosis_stage = $2 WHERE id = $3`,
      [JSON.stringify(messages), aiResponse.stage, sessionId]
    );

    return {
      sessionId,
      message: aiResponse.message,
      stage: aiResponse.stage,
      options: aiResponse.options || [],
      diagnosisSoFar: aiResponse.diagnosisSoFar || null,
    };
  } finally {
    client.release();
  }
}

async function summarizeDiagnosisInternal(
  client: any,
  sessionId: string,
  session: any,
  messages: any[]
): Promise<any> {
  // Build diagnosis summary from accumulated diagnosisSoFar
  const aiMessages = messages.filter((m: any) => m.role === 'ai');
  const lastDiagnosis = aiMessages.length > 0
    ? aiMessages[aiMessages.length - 1].diagnosisSoFar || {}
    : {};

  const userPrompt = `基于以下诊断对话，生成完整的诊断报告：
${JSON.stringify(messages)}

请输出：
{
  "surface": "表面问题",
  "rootCause": "深层原因",
  "keyObstacle": "关键障碍",
  "weakPoints": ["薄弱点1", "薄弱点2"],
  "strengths": ["优势1"],
  "planGoals": ["目标1", "目标2", "目标3"],
  "estimatedWeeks": 3,
  "suggestedTitle": "建议的计划标题",
  "confidence": 0.85
}`;

  let diagnosis;
  try {
    diagnosis = await callLLMWithRetry(DIAGNOSIS_SYSTEM_PROMPT, userPrompt);
  } catch {
    diagnosis = {
      surface: lastDiagnosis.surface || '需要更多信息',
      rootCause: lastDiagnosis.rootCause || '未确定',
      keyObstacle: lastDiagnosis.keyObstacle || '未确定',
      weakPoints: [],
      strengths: [],
      planGoals: ['建立基础', '逐步提高'],
      estimatedWeeks: 4,
      suggestedTitle: '学习计划',
      confidence: 0.3,
    };
  }

  await client.query(
    `UPDATE planner_diagnosis_sessions SET diagnosis_stage = 'done' WHERE id = $1`,
    [sessionId]
  );

  return { sessionId, diagnosis };
}

export async function summarizeDiagnosis(sessionId: string): Promise<any> {
  const client = await pool.connect();
  try {
    const session = await client.query(
      `SELECT * FROM planner_diagnosis_sessions WHERE id = $1`,
      [sessionId]
    );
    if (session.rows.length === 0) throw new Error('Session not found');

    const s = session.rows[0];
    const messages: any[] = Array.isArray(s.messages) ? s.messages : [];
    return summarizeDiagnosisInternal(client, sessionId, s, messages);
  } finally {
    client.release();
  }
}

// ============ Plan Generation ============

export async function queryKnowledgeGraph(diagnosisReport: any): Promise<{
  edges: any[];
  contents: any[];
}> {
  try {
    const edgesResult = await pool.query(
      `SELECT id, source_label, target_label, relation, weight
       FROM knowledge_edges
       WHERE source_label ILIKE ANY($1) OR target_label ILIKE ANY($2)
       LIMIT 50`,
      [
        diagnosisReport.weakPoints || [],
        diagnosisReport.weakPoints || [],
      ]
    );

    const labelSet = new Set<string>();
    edgesResult.rows.forEach((e: any) => {
      labelSet.add(e.source_label);
      labelSet.add(e.target_label);
    });

    let contents: any[] = [];
    if (labelSet.size > 0) {
      const contentsResult = await pool.query(
        `SELECT id, title, content_type, abstract FROM contents
         WHERE status = 'published'
         AND (title ILIKE ANY($1) OR tags && $2::text[])
         ORDER BY published_at DESC LIMIT 20`,
        [
          [...labelSet].map(l => `%${l}%`),
          [...labelSet],
        ]
      );
      contents = contentsResult.rows;
    }

    return { edges: edgesResult.rows, contents };
  } catch (err) {
    console.error('Knowledge graph query failed:', err);
    return { edges: [], contents: [] };
  }
}

export async function generatePlan(sessionId: string, userId: string): Promise<any> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const session = await client.query(
      `SELECT * FROM planner_diagnosis_sessions WHERE id = $1 AND user_id = $2`,
      [sessionId, userId]
    );
    if (session.rows.length === 0) throw new Error('Session not found');

    const s = session.rows[0];
    const messages: any[] = Array.isArray(s.messages) ? s.messages : [];
    const { diagnosis } = await summarizeDiagnosisInternal(client, sessionId, s, messages);

    // Query knowledge graph
    const { edges, contents } = await queryKnowledgeGraph(diagnosis);

    const userPrompt = `诊断报告：${JSON.stringify(diagnosis)}
用户画像：${JSON.stringify(s.profile_snapshot)}
知识图谱关联：${JSON.stringify(edges)}
平台相关内容：${JSON.stringify(contents.slice(0, 10))}

请基于以上信息生成完整的学习计划。`;

    let planContent;
    try {
      planContent = await callLLMWithRetry(PLAN_GENERATION_SYSTEM_PROMPT, userPrompt);
    } catch {
      // Fallback: generic plan template
      planContent = {
        title: diagnosis.suggestedTitle || `${s.profile_snapshot.subject}学习计划`,
        nodes: [
          { id: 'n1', label: '基础概念梳理', type: 'concept', description: '复习基础概念', estimatedMinutes: 60, path_node_id: null },
          { id: 'n2', label: '核心技能训练', type: 'skill', description: '针对性练习', estimatedMinutes: 120, path_node_id: null },
          { id: 'n3', label: '综合应用', type: 'resource', description: '综合练习巩固', estimatedMinutes: 90, path_node_id: null },
        ],
        edges: [
          { source: 'n1', target: 'n2', relation: 'prerequisite' },
          { source: 'n2', target: 'n3', relation: 'next' },
        ],
        weeklyTasks: [
          {
            week: 1, theme: '基础阶段',
            tasks: [
              { day: '周一', duration: 60, nodeId: 'n1', activity: '复习基础概念' },
              { day: '周三', duration: 60, nodeId: 'n1', activity: '完成基础练习' },
              { day: '周五', duration: 90, nodeId: 'n2', activity: '开始核心训练' },
            ],
          },
        ],
        resources: contents.slice(0, 5).map((c: any) => ({
          contentId: c.id,
          title: c.title,
          contentType: c.content_type,
          reason: '平台相关内容推荐',
        })),
      };
    }

    // Build resource list from plan + real contents
    if (planContent.resources && planContent.resources.length > 5) {
      planContent.resources = planContent.resources.slice(0, 5);
    }

    const result = await client.query(
      `INSERT INTO learning_plans (
        user_id, subject, grade, textbook_version, current_score, target_score,
        available_time, learning_style, diagnosis_report, plan_content, status
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active')
      RETURNING id`,
      [
        userId,
        s.profile_snapshot.subject,
        s.profile_snapshot.grade,
        s.profile_snapshot.textbookVersion || null,
        JSON.stringify(s.profile_snapshot.currentScore),
        s.profile_snapshot.targetScore,
        JSON.stringify(s.profile_snapshot.availableTime || []),
        s.profile_snapshot.learningStyle || null,
        JSON.stringify(diagnosis),
        JSON.stringify(planContent),
      ]
    );

    const planId = result.rows[0].id;

    await client.query(
      `UPDATE planner_diagnosis_sessions SET plan_id = $1 WHERE id = $2`,
      [planId, sessionId]
    );

    await client.query('COMMIT');

    return {
      plan: {
        id: planId,
        title: planContent.title,
        subject: s.profile_snapshot.subject,
        grade: s.profile_snapshot.grade,
        status: 'active',
        knowledgeRoute: { nodes: planContent.nodes, edges: planContent.edges },
        weeklyPlan: planContent.weeklyTasks,
        resources: planContent.resources,
        progress: { completedNodes: [], currentNode: null, stuckNodes: [] },
      },
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ============ Plan Management ============

export async function getPlans(
  userId: string,
  filters?: { status?: string; subject?: string; page?: number; limit?: number }
): Promise<{ plans: any[]; total: number }> {
  const page = filters?.page || 1;
  const limit = filters?.limit || 10;
  const offset = (page - 1) * limit;

  let query = `SELECT * FROM learning_plans WHERE user_id = $1`;
  const params: any[] = [userId];
  let paramIndex = 2;

  if (filters?.status) {
    query += ` AND status = $${paramIndex++}`;
    params.push(filters.status);
  } else {
    query += ` AND status != 'archived'`;
  }

  if (filters?.subject) {
    query += ` AND subject = $${paramIndex++}`;
    params.push(filters.subject);
  }

  const countResult = await pool.query(
    query.replace('SELECT *', 'SELECT COUNT(*)'),
    params
  );

  query += ` ORDER BY updated_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
  params.push(limit, offset);

  const result = await pool.query(query, params);

  return {
    plans: result.rows.map(formatPlanRow),
    total: parseInt(countResult.rows[0].count),
  };
}

export async function getPlanById(planId: string, userId: string): Promise<any | null> {
  const result = await pool.query(
    `SELECT * FROM learning_plans WHERE id = $1 AND user_id = $2`,
    [planId, userId]
  );
  if (result.rows.length === 0) return null;
  return formatPlanRow(result.rows[0]);
}

export async function adjustPlan(
  planId: string,
  userId: string,
  feedback: string,
  preserveProgress: boolean
): Promise<any> {
  const client = await pool.connect();
  try {
    const existing = await client.query(
      `SELECT * FROM learning_plans WHERE id = $1 AND user_id = $2`,
      [planId, userId]
    );
    if (existing.rows.length === 0) throw new Error('Plan not found');

    const plan = existing.rows[0];
    const oldProgress = plan.progress || {};

    // Save old progress to history
    const progressHistory = plan.progress_history || [];
    progressHistory.push({
      adjustedAt: new Date().toISOString(),
      snapshot: oldProgress,
    });

    const userPrompt = `原计划：${JSON.stringify(plan.plan_content)}
诊断报告：${JSON.stringify(plan.diagnosis_report)}
用户反馈：${feedback}
${preserveProgress ? `保留的已完成节点：${JSON.stringify(oldProgress.completedNodes || [])}` : '可以重新规划所有节点'}

请基于用户反馈调整计划，输出完整的新计划 JSON。`;

    let newPlanContent;
    try {
      newPlanContent = await callLLMWithRetry(PLAN_GENERATION_SYSTEM_PROMPT, userPrompt);
    } catch {
      throw new Error('计划调整失败，请稍后重试');
    }

    // Preserve progress for nodes that still exist
    let newProgress: any = { completedNodes: [], currentNode: null, stuckNodes: [] };
    if (preserveProgress && oldProgress.completedNodes) {
      const newNodeIds = new Set((newPlanContent.nodes || []).map((n: any) => n.id));
      newProgress.completedNodes = (oldProgress.completedNodes || []).filter((id: string) => newNodeIds.has(id));
    }

    await client.query(
      `UPDATE learning_plans SET plan_content = $1, progress = $2, progress_history = $3 WHERE id = $4`,
      [JSON.stringify(newPlanContent), JSON.stringify(newProgress), JSON.stringify(progressHistory), planId]
    );

    const updated = await getPlanById(planId, userId);
    return { plan: updated };
  } finally {
    client.release();
  }
}

export async function updateProgress(
  planId: string,
  userId: string,
  progress: { completedNodes: string[]; currentNode?: string; stuckNodes?: string[] }
): Promise<any> {
  const result = await pool.query(
    `UPDATE learning_plans SET progress = $1 WHERE id = $2 AND user_id = $3 RETURNING *`,
    [JSON.stringify(progress), planId, userId]
  );
  if (result.rows.length === 0) throw new Error('Plan not found');
  return { plan: formatPlanRow(result.rows[0]) };
}

export async function deletePlan(planId: string, userId: string): Promise<void> {
  const result = await pool.query(
    `UPDATE learning_plans SET status = 'archived' WHERE id = $1 AND user_id = $2`,
    [planId, userId]
  );
  if (result.rowCount === 0) throw new Error('Plan not found');
}

export async function markStuck(
  planId: string,
  userId: string,
  nodeId: string,
  description: string
): Promise<any> {
  // Update progress to mark node as stuck
  const plan = await getPlanById(planId, userId);
  if (!plan) throw new Error('Plan not found');

  const stuckNodes = [...(plan.progress.stuckNodes || []), nodeId];
  await updateProgress(planId, userId, {
    ...plan.progress,
    stuckNodes,
  });

  // Generate light suggestion
  const stuckNode = (plan.knowledgeRoute.nodes || []).find((n: any) => n.id === nodeId);
  const userPrompt = `学生在学习"${stuckNode?.label || nodeId}"节点时卡住了。描述："${description}"。请给出 1-2 条具体的微调建议。输出 JSON：{ "message": "建议内容", "adjustments": [{ "action": "...", "detail": "..." }] }`;

  let suggestion;
  try {
    suggestion = await callLLMWithRetry(DIAGNOSIS_SYSTEM_PROMPT, userPrompt);
  } catch {
    suggestion = {
      message: '建议回到该节点的前置知识再复习一遍，或者尝试用不同的学习资源换个角度理解。',
      adjustments: [{ action: 'review_prerequisites', detail: '复习前置节点' }],
    };
  }

  return { suggestion };
}

// ============ Helpers ============

function formatPlanRow(row: any): any {
  return {
    id: row.id,
    userId: row.user_id,
    subject: row.subject,
    grade: row.grade,
    textbookVersion: row.textbook_version,
    currentScore: row.current_score,
    targetScore: row.target_score,
    availableTime: row.available_time || [],
    learningStyle: row.learning_style,
    diagnosisReport: row.diagnosis_report,
    title: row.plan_content?.title || '',
    knowledgeRoute: { nodes: row.plan_content?.nodes || [], edges: row.plan_content?.edges || [] },
    weeklyPlan: row.plan_content?.weeklyTasks || [],
    resources: row.plan_content?.resources || [],
    progress: row.progress || { completedNodes: [], currentNode: null, stuckNodes: [] },
    progressHistory: row.progress_history || [],
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
```

- [ ] **Step 2: Verify TypeScript compilation**

```bash
cd d:/jiajiao && npx tsc --noEmit server/src/services/ai/plannerService.ts --skipLibCheck
```

预期输出：No errors

- [ ] **Step 3: Commit**

```bash
git add server/src/services/ai/plannerService.ts
git commit -m "feat: add AI planner service (diagnosis + plan generation + knowledge graph query)"
```

---

### Task 5: Planner Routes

**Files:**
- Create: `server/src/routes/planner.ts`

- [ ] **Step 1: Write routes**

创建 `server/src/routes/planner.ts`：

```typescript
import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { profileSchema, answerSchema, feedbackSchema, progressSchema, stuckSchema } from '../validators/planner.js';
import {
  startDiagnosis,
  continueDiagnosis,
  summarizeDiagnosis,
  generatePlan,
  getPlans,
  getPlanById,
  adjustPlan,
  updateProgress,
  deletePlan,
  markStuck,
} from '../services/ai/plannerService.js';

export const plannerRouter = Router();

// All routes require authentication
plannerRouter.use(authenticate);

// ============ Diagnosis ============

plannerRouter.post('/diagnosis/start', async (req, res) => {
  try {
    const parsed = profileSchema.safeParse(req.body.profile);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await startDiagnosis({ ...parsed.data, userId: req.user!.userId });
    res.json(result);
  } catch (err: any) {
    console.error('POST /diagnosis/start error:', err);
    res.status(500).json({ error: '诊断启动失败，请重试' });
  }
});

plannerRouter.post('/diagnosis/continue', async (req, res) => {
  try {
    const parsed = answerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await continueDiagnosis(parsed.data.sessionId, parsed.data.answer);
    res.json(result);
  } catch (err: any) {
    console.error('POST /diagnosis/continue error:', err);
    res.status(500).json({ error: '对话处理失败，请重试' });
  }
});

plannerRouter.post('/diagnosis/summarize', async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId || typeof sessionId !== 'string') {
      res.status(400).json({ error: '缺少 sessionId' });
      return;
    }
    const result = await summarizeDiagnosis(sessionId);
    res.json(result);
  } catch (err: any) {
    console.error('POST /diagnosis/summarize error:', err);
    res.status(500).json({ error: '诊断总结失败，请重试' });
  }
});

// ============ Plan Generation ============

plannerRouter.post('/generate-plan', async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId || typeof sessionId !== 'string') {
      res.status(400).json({ error: '缺少 sessionId' });
      return;
    }
    const result = await generatePlan(sessionId, req.user!.userId);
    res.status(201).json(result);
  } catch (err: any) {
    console.error('POST /generate-plan error:', err);
    res.status(500).json({ error: '计划生成失败，请重试' });
  }
});

// ============ Plan CRUD ============

plannerRouter.get('/plans', async (req, res) => {
  try {
    const { status, subject, page, limit } = req.query;
    const result = await getPlans(req.user!.userId, {
      status: status as string | undefined,
      subject: subject as string | undefined,
      page: page ? parseInt(page as string) : 1,
      limit: limit ? parseInt(limit as string) : 10,
    });
    res.json(result);
  } catch (err: any) {
    console.error('GET /plans error:', err);
    res.status(500).json({ error: '获取计划列表失败' });
  }
});

plannerRouter.get('/plans/:id', async (req, res) => {
  try {
    const plan = await getPlanById(req.params.id, req.user!.userId);
    if (!plan) {
      res.status(404).json({ error: '计划不存在' });
      return;
    }
    res.json({ plan });
  } catch (err: any) {
    console.error('GET /plans/:id error:', err);
    res.status(500).json({ error: '获取计划详情失败' });
  }
});

plannerRouter.post('/plans/:id/adjust', async (req, res) => {
  try {
    const parsed = feedbackSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await adjustPlan(
      req.params.id,
      req.user!.userId,
      parsed.data.feedback,
      parsed.data.preserveProgress
    );
    res.json(result);
  } catch (err: any) {
    console.error('POST /plans/:id/adjust error:', err);
    res.status(500).json({ error: err.message || '计划调整失败' });
  }
});

plannerRouter.patch('/plans/:id/progress', async (req, res) => {
  try {
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await updateProgress(req.params.id, req.user!.userId, parsed.data);
    res.json(result);
  } catch (err: any) {
    console.error('PATCH /plans/:id/progress error:', err);
    res.status(500).json({ error: '更新进度失败' });
  }
});

plannerRouter.delete('/plans/:id', async (req, res) => {
  try {
    await deletePlan(req.params.id, req.user!.userId);
    res.json({ ok: true });
  } catch (err: any) {
    console.error('DELETE /plans/:id error:', err);
    res.status(500).json({ error: '删除计划失败' });
  }
});

plannerRouter.post('/plans/:id/stuck', async (req, res) => {
  try {
    const parsed = stuckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await markStuck(
      req.params.id,
      req.user!.userId,
      parsed.data.nodeId,
      parsed.data.description
    );
    res.json(result);
  } catch (err: any) {
    console.error('POST /plans/:id/stuck error:', err);
    res.status(500).json({ error: '卡点分析失败' });
  }
});
```

- [ ] **Step 2: Verify compilation**

```bash
cd d:/jiajiao && npx tsc --noEmit server/src/routes/planner.ts --skipLibCheck
```

- [ ] **Step 3: Commit**

```bash
git add server/src/routes/planner.ts
git commit -m "feat: add planner API routes (10 endpoints: diagnosis×3, generate-plan, plans CRUD×5, stuck)"
```

---

### Task 6: Register Route in app.ts

**Files:**
- Modify: `server/src/app.ts`

- [ ] **Step 1: Import and register planner route**

在 `server/src/app.ts` 中，找到其他路由注册行（如 `app.use('/api/learning-paths', learningPathsRouter)`），在其后添加：

```typescript
import { plannerRouter } from './routes/planner.js';
// ... 在适当位置添加:
app.use('/api/planner', plannerRouter);
```

- [ ] **Step 2: Commit**

```bash
git add server/src/app.ts
git commit -m "feat: register /api/planner routes"
```

---

### Task 7: Mock Data & Handlers

**Files:**
- Create: `src/mocks/handlers/planner.ts`
- Modify: `src/mocks/data.ts`
- Modify: `src/mocks/handlers/index.ts`

- [ ] **Step 1: Add mock data to data.ts**

在 `src/mocks/data.ts` 末尾追加：

```typescript
// ============ Mock Planner Data ============

export const mockPlans: any[] = [
  {
    id: 'plan-001',
    user_id: 'user-001',
    subject: '数学',
    grade: '高二',
    textbook_version: '人教版',
    current_score: { score: 85, fullMark: 150 },
    target_score: 115,
    available_time: ['weekday_evening', 'weekend'],
    learning_style: '读写型',
    diagnosis_report: {
      surface: '三角函数恒等变换解题无思路',
      rootCause: '缺乏解题策略',
      keyObstacle: '畏难情绪',
      weakPoints: ['三角恒等变换', '诱导公式应用'],
      strengths: ['基础代数运算'],
      planGoals: ['建立解题框架', '拆解10道母题', '每日微习惯'],
      estimatedWeeks: 3,
      suggestedTitle: '3周突破三角函数',
      confidence: 0.85,
    },
    plan_content: {
      title: '3周突破三角函数',
      nodes: [
        { id: 'n1', label: '弧度制与任意角', type: 'concept', description: '理解弧度制定义和任意角概念', estimatedMinutes: 45, path_node_id: null },
        { id: 'n2', label: '诱导公式体系', type: 'skill', description: '掌握全部诱导公式及其推导', estimatedMinutes: 90, path_node_id: null, contentIds: [1, 2] },
        { id: 'n3', label: '和差化积与积化和差', type: 'skill', description: '记忆和运用和差化积公式', estimatedMinutes: 120, path_node_id: null },
        { id: 'n4', label: '三角恒等变换综合', type: 'resource', description: '综合运用各类公式解题', estimatedMinutes: 150, path_node_id: null },
        { id: 'n5', label: '三角函数图像变换', type: 'concept', description: '掌握振幅、周期、相位变换', estimatedMinutes: 90, path_node_id: null },
      ],
      edges: [
        { source: 'n1', target: 'n2', relation: 'prerequisite' },
        { source: 'n2', target: 'n3', relation: 'prerequisite' },
        { source: 'n3', target: 'n4', relation: 'prerequisite' },
        { source: 'n1', target: 'n5', relation: 'related' },
      ],
      weeklyTasks: [
        {
          week: 1, theme: '重建三角基础',
          tasks: [
            { day: '周一', duration: 60, nodeId: 'n1', activity: '看弧度制视频 + 基础练习5道' },
            { day: '周三', duration: 90, nodeId: 'n2', activity: '背诱导公式口诀 + 练习10道' },
            { day: '周五', duration: 60, nodeId: 'n2', activity: '诱导公式应用专项训练' },
          ],
        },
        {
          week: 2, theme: '攻克恒等变换',
          tasks: [
            { day: '周一', duration: 90, nodeId: 'n3', activity: '和差化积公式推导 + 练习' },
            { day: '周三', duration: 120, nodeId: 'n4', activity: '综合恒等变换练习' },
            { day: '周五', duration: 60, nodeId: 'n4', activity: '错题整理与反思' },
          ],
        },
        {
          week: 3, theme: '综合提升',
          tasks: [
            { day: '周一', duration: 90, nodeId: 'n5', activity: '图像变换专项' },
            { day: '周三', duration: 120, nodeId: 'n4', activity: '模拟题综合训练' },
            { day: '周五', duration: 60, nodeId: 'n4', activity: '查漏补缺' },
          ],
        },
      ],
      resources: [
        { contentId: 1, title: '三角函数核心公式推导', contentType: 'knowledge', reason: '系统讲解诱导公式' },
        { contentId: 2, title: '恒等变换解题套路总结', contentType: 'knowledge', reason: '解题策略文章' },
      ],
    },
    progress: { completedNodes: ['n1', 'n2'], currentNode: 'n3', stuckNodes: [] },
    progress_history: [],
    status: 'active',
    created_at: '2026-06-15T10:00:00Z',
    updated_at: '2026-06-20T08:00:00Z',
  },
];

export const mockDiagnosisSessions: any[] = [];
```

- [ ] **Step 2: Write MSW handlers**

创建 `src/mocks/handlers/planner.ts`：

```typescript
import { http, HttpResponse, delay } from 'msw';
import { mockPlans, mockDiagnosisSessions } from '../data';

let plans = [...mockPlans.map(formatMockPlan)];
let sessions: any[] = [...mockDiagnosisSessions];

function formatMockPlan(row: any): any {
  return {
    id: row.id,
    userId: row.user_id,
    subject: row.subject,
    grade: row.grade,
    textbookVersion: row.textbook_version,
    currentScore: row.current_score,
    targetScore: row.target_score,
    availableTime: row.available_time,
    learningStyle: row.learning_style,
    diagnosisReport: row.diagnosis_report,
    title: row.plan_content?.title || '',
    knowledgeRoute: { nodes: row.plan_content?.nodes || [], edges: row.plan_content?.edges || [] },
    weeklyPlan: row.plan_content?.weeklyTasks || [],
    resources: row.plan_content?.resources || [],
    progress: row.progress || { completedNodes: [], currentNode: null, stuckNodes: [] },
    progressHistory: row.progress_history || [],
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const plannerHandlers = [
  // Start diagnosis
  http.post('/api/planner/diagnosis/start', async ({ request }) => {
    await delay(800);
    const body = await request.json() as any;
    const sessionId = 'session-' + Date.now();
    const newSession = {
      id: sessionId,
      user_id: 'user-001',
      plan_id: null,
      profile_snapshot: body.profile,
      messages: [{
        role: 'ai',
        content: `了解了，你现在是${body.profile.grade}，${body.profile.subject}目前 ${body.profile.currentScore.score} 分（满分 ${body.profile.currentScore.fullMark}）。在你看来，目前最让你头疼的是哪个具体板块？`,
        options: ['函数与导数', '解析几何', '概率统计', '三角函数'],
        stage: 'open',
        diagnosisSoFar: null,
      }],
      diagnosis_stage: 'open',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    sessions.push(newSession);
    return HttpResponse.json({
      sessionId,
      message: newSession.messages[0].content,
      stage: 'open',
      options: newSession.messages[0].options,
      diagnosisSoFar: null,
    });
  }),

  // Continue diagnosis
  http.post('/api/planner/diagnosis/continue', async ({ request }) => {
    await delay(1000);
    const body = await request.json() as any;
    const session = sessions.find(s => s.id === body.sessionId);
    if (!session) return HttpResponse.json({ error: '会话不存在' }, { status: 404 });

    session.messages.push({ role: 'user', content: body.answer });

    const userRounds = session.messages.filter((m: any) => m.role === 'user').length;
    let stage, message, options, diagnosisSoFar;

    if (userRounds === 1) {
      stage = 'module';
      message = '函数确实是高中数学的大关卡。在三角函数这个板块，主要是哪部分困扰你？';
      options = ['A. 基本概念（弧度制、任意角）', 'B. 三角恒等变换（和差化积）', 'C. 三角函数的图像与性质'];
      diagnosisSoFar = { surface: '三角函数困难', rootCause: null, keyObstacle: null };
    } else if (userRounds === 2) {
      stage = 'ability';
      message = '明白了，三角恒等变换是卡点。你通常是在哪一步卡住？公式记混了？还是看到题目没思路？';
      options = ['A. 公式记混，不知道该用哪个', 'B. 公式背了但看到题没思路', 'C. 代数运算基础不够熟练'];
      diagnosisSoFar = { surface: '三角恒等变换解题无思路', rootCause: null, keyObstacle: null };
    } else if (userRounds === 3) {
      stage = 'habit';
      message = '看到题没思路——这个很关键。我们再了解一下你的学习习惯：';
      options = ['A. 上课能听懂，但自己做题就废', 'B. 做单一类型题还行，综合题就乱', 'C. 看到复杂题就有畏难情绪'];
      diagnosisSoFar = { surface: '三角恒等变换解题无思路', rootCause: '缺乏解题策略', keyObstacle: null };
    } else {
      stage = 'done';
      message = '好的，我了解了。诊断已经比较清晰了，我们来总结一下？';
      options = [];
      diagnosisSoFar = { surface: '三角恒等变换解题无思路', rootCause: '缺乏解题策略', keyObstacle: '畏难情绪' };
    }

    const aiMsg = { role: 'ai', content: message, options, stage, diagnosisSoFar };
    session.messages.push(aiMsg);
    session.diagnosis_stage = stage;

    return HttpResponse.json({ sessionId: body.sessionId, message, stage, options, diagnosisSoFar });
  }),

  // Summarize diagnosis
  http.post('/api/planner/diagnosis/summarize', async ({ request }) => {
    await delay(1200);
    const body = await request.json() as any;
    return HttpResponse.json({
      sessionId: body.sessionId,
      diagnosis: {
        surface: '三角函数恒等变换解题无思路',
        rootCause: '缺乏解题策略',
        keyObstacle: '畏难情绪',
        weakPoints: ['三角恒等变换', '诱导公式应用', '辅助角公式'],
        strengths: ['基础代数运算'],
        planGoals: ['建立解题框架', '拆解10道母题', '每日微习惯'],
        estimatedWeeks: 3,
        suggestedTitle: '3周突破三角函数',
        confidence: 0.85,
      },
    });
  }),

  // Generate plan
  http.post('/api/planner/generate-plan', async ({ request }) => {
    await delay(2500);
    const newPlan = { ...mockPlans[0], id: 'plan-' + Date.now() };
    const formatted = formatMockPlan(newPlan);
    plans.unshift(formatted);
    return HttpResponse.json({ plan: formatted }, { status: 201 });
  }),

  // List plans
  http.get('/api/planner/plans', async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const subject = url.searchParams.get('subject');
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '10');
    let result = [...plans];
    if (status) result = result.filter(p => p.status === status);
    else result = result.filter(p => p.status !== 'archived');
    if (subject) result = result.filter(p => p.subject === subject);
    const total = result.length;
    const start = (page - 1) * limit;
    return HttpResponse.json({ plans: result.slice(start, start + limit), total, page, limit });
  }),

  // Get plan by ID
  http.get('/api/planner/plans/:id', async ({ params }) => {
    await delay(200);
    const plan = plans.find(p => p.id === params.id);
    if (!plan) return HttpResponse.json({ error: '计划不存在' }, { status: 404 });
    return HttpResponse.json({ plan });
  }),

  // Adjust plan
  http.post('/api/planner/plans/:id/adjust', async ({ request, params }) => {
    await delay(2000);
    const plan = plans.find(p => p.id === params.id);
    if (!plan) return HttpResponse.json({ error: '计划不存在' }, { status: 404 });
    return HttpResponse.json({ plan });
  }),

  // Update progress
  http.patch('/api/planner/plans/:id/progress', async ({ request, params }) => {
    await delay(300);
    const body = await request.json() as any;
    const plan = plans.find(p => p.id === params.id);
    if (!plan) return HttpResponse.json({ error: '计划不存在' }, { status: 404 });
    plan.progress = { completedNodes: body.completedNodes, currentNode: body.currentNode || null, stuckNodes: body.stuckNodes || [] };
    return HttpResponse.json({ plan });
  }),

  // Delete plan
  http.delete('/api/planner/plans/:id', async ({ params }) => {
    await delay(300);
    const plan = plans.find(p => p.id === params.id);
    if (!plan) return HttpResponse.json({ error: '计划不存在' }, { status: 404 });
    plan.status = 'archived';
    return HttpResponse.json({ ok: true });
  }),

  // Mark stuck
  http.post('/api/planner/plans/:id/stuck', async ({ request, params }) => {
    await delay(1000);
    return HttpResponse.json({
      suggestion: {
        message: '看来这个知识点需要再细化一下。建议回到前置知识复习一遍，然后用更简单的题目重新建立信心。',
        adjustments: [
          { action: 'review_prerequisites', detail: '复习前置节点内容' },
          { action: 'simpler_exercises', detail: '从更简单的题目开始' },
        ],
      },
    });
  }),
];
```

- [ ] **Step 3: Register planner handlers in index.ts**

在 `src/mocks/handlers/index.ts` 中添加导入和展开：

```typescript
import { plannerHandlers } from './planner';
// 在 handlers 数组中添加: ...plannerHandlers,
```

- [ ] **Step 4: Commit**

```bash
git add src/mocks/data.ts src/mocks/handlers/planner.ts src/mocks/handlers/index.ts
git commit -m "feat: add MSW mock handlers and data for planner endpoints"
```

---

### Task 8: Planner Store

**Files:**
- Create: `src/store/plannerStore.ts`

- [ ] **Step 1: Write Zustand store**

创建 `src/store/plannerStore.ts`：

```typescript
import { create } from 'zustand';
import type { PlannerProfile, DiagnosisMessage, DiagnosisReport, LearningPlan } from '@/types';

// ============ Wizard State ============
interface WizardState {
  step: 1 | 2 | 3 | 4;
  setStep: (step: 1 | 2 | 3 | 4) => void;
  reset: () => void;
}

export const useWizardStore = create<WizardState>((set) => ({
  step: 1,
  setStep: (step) => set({ step }),
  reset: () => set({ step: 1 }),
}));

// ============ Diagnosis State ============
interface DiagnosisState {
  profile: PlannerProfile | null;
  sessionId: string | null;
  messages: DiagnosisMessage[];
  diagnosisStage: string;
  diagnosisReport: DiagnosisReport | null;
  diagnosisLoading: boolean;
  submitProfile: (profile: PlannerProfile) => Promise<void>;
  sendAnswer: (answer: string) => Promise<void>;
  skipQuestion: () => Promise<void>;
  requestSummary: () => Promise<void>;
  resumeDiagnosis: (sessionId: string) => Promise<void>;
  resetDiagnosis: () => void;
}

export const useDiagnosisStore = create<DiagnosisState>((set, get) => ({
  profile: null,
  sessionId: null,
  messages: [],
  diagnosisStage: '',
  diagnosisReport: null,
  diagnosisLoading: false,

  submitProfile: async (profile) => {
    set({ diagnosisLoading: true, profile });
    try {
      const res = await fetch('/api/planner/diagnosis/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ profile }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || '启动诊断失败');
      }
      const data = await res.json();
      set({
        sessionId: data.sessionId,
        messages: [{ role: 'ai', content: data.message, options: data.options, stage: data.stage }],
        diagnosisStage: data.stage,
        diagnosisLoading: false,
      });
      // Save sessionId to localStorage for recovery
      localStorage.setItem('planner_sessionId', data.sessionId);
    } catch (err: any) {
      set({ diagnosisLoading: false });
      throw err;
    }
  },

  sendAnswer: async (answer) => {
    const { sessionId, messages } = get();
    if (!sessionId) return;
    set({ diagnosisLoading: true, messages: [...messages, { role: 'user', content: answer }] });
    try {
      const res = await fetch('/api/planner/diagnosis/continue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sessionId, answer }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || '对话失败');
      }
      const data = await res.json();
      set({
        messages: [...get().messages, { role: 'ai', content: data.message, options: data.options, stage: data.stage }],
        diagnosisStage: data.stage,
        diagnosisLoading: false,
      });
      if (data.stage === 'done') {
        await get().requestSummary();
      }
    } catch (err: any) {
      set({ diagnosisLoading: false });
      throw err;
    }
  },

  skipQuestion: async () => {
    await get().sendAnswer('跳过');
  },

  requestSummary: async () => {
    const { sessionId } = get();
    if (!sessionId) return;
    set({ diagnosisLoading: true });
    try {
      const res = await fetch('/api/planner/diagnosis/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) throw new Error('生成诊断摘要失败');
      const data = await res.json();
      set({ diagnosisReport: data.diagnosis, diagnosisLoading: false });
    } catch (err: any) {
      set({ diagnosisLoading: false });
      throw err;
    }
  },

  resumeDiagnosis: async (sessionId) => {
    set({ sessionId, diagnosisLoading: true });
    try {
      const res = await fetch('/api/planner/diagnosis/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ profile: { grade: '', subject: '', currentScore: { score: 0, fullMark: 150 }, targetScore: 0, textbookVersion: '' } }),
      });
      const data = await res.json();
      set({
        sessionId: data.sessionId,
        messages: [{ role: 'ai', content: data.message, options: data.options, stage: data.stage }],
        diagnosisStage: data.stage,
        diagnosisLoading: false,
      });
    } catch {
      set({ diagnosisLoading: false });
    }
  },

  resetDiagnosis: () => set({
    sessionId: null,
    messages: [],
    diagnosisStage: '',
    diagnosisReport: null,
    diagnosisLoading: false,
  }),
}));

// ============ Plan State ============
interface PlanState {
  currentPlan: LearningPlan | null;
  plans: LearningPlan[];
  planGenerating: boolean;
  fetchPlans: (filters?: { status?: string; subject?: string; page?: number }) => Promise<void>;
  generatePlan: () => Promise<void>;
  adjustPlan: (feedback: string, preserveProgress?: boolean) => Promise<void>;
  updateProgress: (completedNodes: string[], currentNode?: string, stuckNodes?: string[]) => Promise<void>;
  markStuck: (nodeId: string, description: string) => Promise<void>;
  deletePlan: (planId: string) => Promise<void>;
}

export const usePlanStore = create<PlanState>((set, get) => ({
  currentPlan: null,
  plans: [],
  planGenerating: false,

  fetchPlans: async (filters) => {
    try {
      const params = new URLSearchParams();
      if (filters?.status) params.set('status', filters.status);
      if (filters?.subject) params.set('subject', filters.subject);
      if (filters?.page) params.set('page', String(filters.page));
      params.set('limit', '10');
      const res = await fetch(`/api/planner/plans?${params}`, { credentials: 'include' });
      if (!res.ok) throw new Error('获取计划列表失败');
      const data = await res.json();
      set({ plans: data.plans });
    } catch (err: any) {
      console.error('fetchPlans error:', err);
    }
  },

  generatePlan: async () => {
    const sessionId = useDiagnosisStore.getState().sessionId;
    if (!sessionId) return;
    set({ planGenerating: true });
    try {
      const res = await fetch('/api/planner/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ sessionId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || '计划生成失败');
      }
      const data = await res.json();
      set({ currentPlan: data.plan, planGenerating: false });
      localStorage.removeItem('planner_sessionId');
    } catch (err: any) {
      set({ planGenerating: false });
      throw err;
    }
  },

  adjustPlan: async (feedback, preserveProgress = true) => {
    const { currentPlan } = get();
    if (!currentPlan) return;
    set({ planGenerating: true });
    try {
      const res = await fetch(`/api/planner/plans/${currentPlan.id}/adjust`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ feedback, preserveProgress }),
      });
      if (!res.ok) throw new Error('计划调整失败');
      const data = await res.json();
      set({ currentPlan: data.plan, planGenerating: false });
    } catch (err: any) {
      set({ planGenerating: false });
      throw err;
    }
  },

  updateProgress: async (completedNodes, currentNode, stuckNodes) => {
    const { currentPlan } = get();
    if (!currentPlan) return;
    // Optimistic update
    set({
      currentPlan: {
        ...currentPlan,
        progress: { completedNodes, currentNode: currentNode || null, stuckNodes: stuckNodes || [] },
      },
    });
    try {
      const res = await fetch(`/api/planner/plans/${currentPlan.id}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ completedNodes, currentNode, stuckNodes }),
      });
      if (!res.ok) throw new Error('更新进度失败');
      const data = await res.json();
      set({ currentPlan: data.plan });
    } catch (err: any) {
      console.error('updateProgress error:', err);
    }
  },

  markStuck: async (nodeId, description) => {
    const { currentPlan } = get();
    if (!currentPlan) return;
    try {
      const res = await fetch(`/api/planner/plans/${currentPlan.id}/stuck`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ nodeId, description }),
      });
      if (!res.ok) throw new Error('标记卡点失败');
      const data = await res.json();
      return data.suggestion;
    } catch (err: any) {
      console.error('markStuck error:', err);
      return null;
    }
  },

  deletePlan: async (planId) => {
    try {
      const res = await fetch(`/api/planner/plans/${planId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('删除计划失败');
      set({ plans: get().plans.filter(p => p.id !== planId) });
    } catch (err: any) {
      console.error('deletePlan error:', err);
    }
  },
}));
```

- [ ] **Step 2: Commit**

```bash
git add src/store/plannerStore.ts
git commit -m "feat: add planner Zustand store (diagnosis/plan/wizard domains)"
```

---

### Task 9: UI Components - ProfileForm

**Files:**
- Create: `src/components/planner/ProfileForm.tsx`

- [ ] **Step 1: Write ProfileForm component**

```tsx
import { useState } from 'react';
import { useWizardStore, useDiagnosisStore } from '@/store/plannerStore';
import type { PlannerProfile } from '@/types';

const GRADES: Record<string, string[]> = {
  '初中': ['初一', '初二', '初三'],
  '高中': ['高一', '高二', '高三'],
};

const SUBJECTS = ['数学', '英语', '物理', '化学'];
const TEXTBOOK_VERSIONS = ['人教版', '北师大版', '苏教版', '沪教版', '不指定', '不确定'];
const LEARNING_STYLES = ['视觉型', '听觉型', '读写型', '动觉型'];

export function ProfileForm() {
  const setStep = useWizardStore(s => s.setStep);
  const { submitProfile, diagnosisLoading } = useDiagnosisStore();

  const [stage, setStage] = useState('');
  const [grade, setGrade] = useState('');
  const [subject, setSubject] = useState('');
  const [score, setScore] = useState('');
  const [fullMark, setFullMark] = useState('150');
  const [targetScore, setTargetScore] = useState('');
  const [textbookVersion, setTextbookVersion] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [availableTime, setAvailableTime] = useState<string[]>([]);
  const [learningStyle, setLearningStyle] = useState('');
  const [error, setError] = useState('');

  const toggleTime = (val: string) => {
    setAvailableTime(prev => prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!stage || !grade || !subject) {
      setError('请填写学段、年级和学科');
      return;
    }
    if (!score || !fullMark || !targetScore) {
      setError('请填写分数信息');
      return;
    }

    const profile: PlannerProfile = {
      grade,
      subject,
      currentScore: { score: Number(score), fullMark: Number(fullMark) },
      targetScore: Number(targetScore),
      textbookVersion: textbookVersion || '不指定',
      availableTime: availableTime.length > 0 ? availableTime : undefined,
      learningStyle: learningStyle || undefined,
    };

    try {
      await submitProfile(profile);
      setStep(2);
    } catch (err: any) {
      setError(err.message || '提交失败');
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      <h2 className="text-xl font-semibold mb-2">基本信息</h2>
      <p className="text-sm text-muted-foreground mb-6">💡 预计占用 1 分钟，帮 AI 更了解你的学习情况</p>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 学段 + 年级 */}
        <div>
          <label className="block text-sm font-medium mb-2">学段 · 年级 <span className="text-destructive">*</span></label>
          <div className="flex gap-2">
            <select value={stage} onChange={e => { setStage(e.target.value); setGrade(''); }} className="flex-1 border rounded-lg px-3 py-2 text-sm">
              <option value="">选择学段</option>
              <option value="初中">初中</option>
              <option value="高中">高中</option>
            </select>
            <select value={grade} onChange={e => setGrade(e.target.value)} className="flex-1 border rounded-lg px-3 py-2 text-sm" disabled={!stage}>
              <option value="">选择年级</option>
              {(GRADES[stage] || []).map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>

        {/* 学科 */}
        <div>
          <label className="block text-sm font-medium mb-2">学科 <span className="text-destructive">*</span></label>
          <div className="flex gap-2 flex-wrap">
            {SUBJECTS.map(s => (
              <button key={s} type="button" onClick={() => setSubject(s)}
                className={`px-4 py-2 rounded-lg text-sm border ${subject === s ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                {s}
              </button>
            ))}
            <button type="button" className="px-3 py-2 rounded-lg border border-dashed text-xs text-muted-foreground">+ 添加其他</button>
          </div>
        </div>

        {/* 分数 */}
        <div>
          <label className="block text-sm font-medium mb-2">成绩情况 <span className="text-destructive">*</span></label>
          <div className="flex gap-2 items-center text-sm">
            <input type="number" value={score} onChange={e => setScore(e.target.value)} className="w-20 border rounded-lg px-3 py-2 text-center" placeholder="85" />
            <span className="text-muted-foreground">分 / 满分</span>
            <input type="number" value={fullMark} onChange={e => setFullMark(e.target.value)} className="w-20 border rounded-lg px-3 py-2 text-center" placeholder="150" />
            <span className="text-muted-foreground">→ 目标</span>
            <input type="number" value={targetScore} onChange={e => setTargetScore(e.target.value)} className="w-20 border rounded-lg px-3 py-2 text-center" placeholder="115" />
          </div>
        </div>

        {/* 教材版本 */}
        <div>
          <label className="block text-sm font-medium mb-2">教材版本 <span className="text-destructive">*</span></label>
          <select value={textbookVersion} onChange={e => setTextbookVersion(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
            <option value="">选择教材版本</option>
            {TEXTBOOK_VERSIONS.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
          {textbookVersion === '不确定' && (
            <p className="text-xs text-muted-foreground mt-1">AI 会在诊断中通过"目前学到哪个章节"帮你间接确认</p>
          )}
        </div>

        {/* 可选信息 */}
        <div className="border border-dashed rounded-lg p-4">
          <button type="button" onClick={() => setShowOptional(!showOptional)} className="text-sm text-muted-foreground w-full text-left">
            ⚙️ 可选信息（让计划更精准）{showOptional ? '▾' : '▸'}
          </button>
          {showOptional && (
            <div className="mt-4 space-y-4">
              {/* 可用时间 */}
              <div>
                <label className="block text-sm font-medium mb-2">可用学习时间</label>
                <div className="flex gap-2 flex-wrap">
                  {[
                    { value: 'weekday_morning', label: '🌅 平日上午' },
                    { value: 'weekday_evening', label: '🌙 平日晚上' },
                    { value: 'weekend', label: '📅 周末' },
                  ].map(t => (
                    <button key={t.value} type="button" onClick={() => toggleTime(t.value)}
                      className={`px-3 py-1.5 rounded-lg text-xs border ${availableTime.includes(t.value) ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 学习风格 */}
              <div>
                <label className="block text-sm font-medium mb-2">学习风格</label>
                <div className="flex gap-2 flex-wrap">
                  {LEARNING_STYLES.map(s => (
                    <button key={s} type="button" onClick={() => setLearningStyle(s)}
                      className={`px-3 py-1.5 rounded-lg text-xs border ${learningStyle === s ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <button type="submit" disabled={diagnosisLoading}
          className="w-full bg-primary text-primary-foreground py-3 rounded-xl font-medium disabled:opacity-50">
          {diagnosisLoading ? '正在启动诊断...' : '让 AI 为你诊断 →'}
        </button>
      </form>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/planner/ProfileForm.tsx
git commit -m "feat: add ProfileForm component (Step 1 of learning planner wizard)"
```

---

### Task 10: UI Components - DiagnosisChat

**Files:**
- Create: `src/components/planner/DiagnosisChat.tsx`

- [ ] **Step 1: Write DiagnosisChat component**

```tsx
import { useState, useRef, useEffect } from 'react';
import { useDiagnosisStore, useWizardStore } from '@/store/plannerStore';

export function DiagnosisChat() {
  const { messages, sendAnswer, skipQuestion, diagnosisLoading, resetDiagnosis } = useDiagnosisStore();
  const setStep = useWizardStore(s => s.setStep);
  const [input, setInput] = useState('');
  const chatEnd = useRef<HTMLDivElement>(null);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const handleSend = async (text?: string) => {
    const msg = text || input.trim();
    if (!msg || diagnosisLoading) return;
    setInput('');
    try {
      await sendAnswer(msg);
    } catch {}
  };

  const handleReset = () => {
    if (confirm('确定要重新开始诊断吗？当前对话将丢失。')) {
      resetDiagnosis();
      setStep(1);
    }
  };

  const lastMsg = messages[messages.length - 1];

  return (
    <div className="max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">AI 诊断</h2>
        <button onClick={handleReset} className="text-xs text-muted-foreground hover:text-destructive">重新开始</button>
      </div>

      {/* Chat area */}
      <div className="border rounded-xl p-4 bg-muted/20 min-h-[350px] max-h-[500px] overflow-y-auto mb-4 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : ''}`}>
            {msg.role === 'ai' && (
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm flex-shrink-0">🤖</div>
            )}
            <div className={msg.role === 'ai' ? 'flex-1' : ''}>
              <div className={`rounded-xl px-4 py-2.5 text-sm leading-relaxed inline-block ${
                msg.role === 'ai' ? 'bg-background border max-w-full' : 'bg-primary/10 border border-primary/20'
              }`}>
                {msg.content}
              </div>
              {/* Options */}
              {msg.role === 'ai' && msg.options && msg.options.length > 0 && i === messages.length - 1 && (
                <div className="mt-2 flex flex-col gap-1.5">
                  {msg.options.map((opt, j) => (
                    <button key={j} onClick={() => handleSend(opt)}
                      className="text-left px-3 py-2 border rounded-lg text-sm hover:bg-muted transition-colors">
                      <b>{String.fromCharCode(65 + j)}.</b> {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {msg.role === 'user' && (
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm flex-shrink-0">👤</div>
            )}
          </div>
        ))}
        {diagnosisLoading && (
          <div className="flex gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm">🤖</div>
            <div className="bg-background border rounded-xl px-4 py-2.5 text-sm text-muted-foreground animate-pulse">思考中...</div>
          </div>
        )}
        <div ref={chatEnd} />
      </div>

      {/* Input area */}
      <div className="flex gap-2">
        <input
          type="text" value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder="输入你的回答，或点击上方选项..."
          className="flex-1 border rounded-lg px-4 py-2.5 text-sm"
          disabled={diagnosisLoading}
        />
        <button onClick={() => handleSend()} disabled={diagnosisLoading || !input.trim()}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm disabled:opacity-50">
          发送
        </button>
      </div>
      <div className="text-right mt-1">
        <button onClick={skipQuestion} disabled={diagnosisLoading}
          className="text-xs text-muted-foreground hover:underline">
          跳过，让AI换个方式问 →
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/planner/DiagnosisChat.tsx
git commit -m "feat: add DiagnosisChat component (Step 2 of learning planner wizard)"
```

---

### Task 11: UI Components - DiagnosisSummary & PlanView, KnowledgeRouteTab, WeeklyPlanTab, ResourcesTab, PlanCard

**Files:**
- Create: `src/components/planner/DiagnosisSummary.tsx`
- Create: `src/components/planner/PlanView.tsx`
- Create: `src/components/planner/KnowledgeRouteTab.tsx`
- Create: `src/components/planner/WeeklyPlanTab.tsx`
- Create: `src/components/planner/ResourcesTab.tsx`
- Create: `src/components/planner/PlanCard.tsx`

- [ ] **Step 1: Write DiagnosisSummary.tsx**

```tsx
import { useState } from 'react';
import { useDiagnosisStore, useWizardStore, usePlanStore } from '@/store/plannerStore';

export function DiagnosisSummary() {
  const diagnosisReport = useDiagnosisStore(s => s.diagnosisReport);
  const setStep = useWizardStore(s => s.setStep);
  const { generatePlan, planGenerating } = usePlanStore();
  const [error, setError] = useState('');

  if (!diagnosisReport) {
    return <div className="text-center py-8 text-muted-foreground">暂无诊断结果</div>;
  }

  const handleGenerate = async () => {
    setError('');
    try {
      await generatePlan();
      setStep(4);
    } catch (err: any) {
      setError(err.message || '计划生成失败');
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      <div className="text-center mb-6">
        <div className="text-4xl mb-2">🔍</div>
        <h2 className="text-xl font-semibold">诊断完成</h2>
        <p className="text-sm text-muted-foreground">根据我们的交流，我帮你梳理了问题核心：</p>
      </div>

      {/* Confidence */}
      <div className="text-center mb-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-muted rounded-full text-xs">
          AI 对诊断结果有 <b>{Math.round(diagnosisReport.confidence * 100)}%</b> 的信心
        </div>
      </div>

      {/* Diagnosis cards */}
      <div className="space-y-3 mb-4">
        <DiagnosisCard emoji="🔴" label="表面问题" value={diagnosisReport.surface} color="border-l-red-400" />
        <DiagnosisCard emoji="🟡" label="深层原因" value={diagnosisReport.rootCause} color="border-l-yellow-400" />
        <DiagnosisCard emoji="🔵" label="关键障碍" value={diagnosisReport.keyObstacle} color="border-l-blue-400" />
      </div>

      {/* Plan goals */}
      <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-4 mb-6">
        <h4 className="font-medium text-sm mb-2">🎯 接下来，AI 将围绕以下目标生成计划：</h4>
        <ol className="list-decimal list-inside text-sm space-y-1">
          {diagnosisReport.planGoals.map((g, i) => <li key={i}>{g}</li>)}
        </ol>
        <p className="text-xs text-muted-foreground mt-2">预计周期：{diagnosisReport.estimatedWeeks} 周</p>
      </div>

      {error && <p className="text-sm text-destructive mb-4">{error}</p>}

      <div className="flex gap-3">
        <button onClick={handleGenerate} disabled={planGenerating}
          className="flex-1 bg-primary text-primary-foreground py-3 rounded-xl font-medium disabled:opacity-50">
          {planGenerating ? '正在生成计划...' : '✅ 确认，生成学习计划'}
        </button>
        <button onClick={() => setStep(2)} className="px-4 py-3 border rounded-xl text-sm text-muted-foreground">
          调整诊断
        </button>
      </div>
    </div>
  );
}

function DiagnosisCard({ emoji, label, value, color }: { emoji: string; label: string; value: string; color: string }) {
  return (
    <div className={`bg-background border rounded-xl p-4 ${color} border-l-4`}>
      <div className="flex gap-3 items-start">
        <span className="text-lg">{emoji}</span>
        <div>
          <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
          <p className="text-sm">{value}</p>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write KnowledgeRouteTab.tsx**

```tsx
import { useState, useEffect } from 'react';
import type { LearningPlan, PlanNode } from '@/types';
import { usePlanStore } from '@/store/plannerStore';

export function KnowledgeRouteTab({ plan }: { plan: LearningPlan }) {
  const { updateProgress, markStuck } = usePlanStore();
  const { nodes, edges } = plan.knowledgeRoute;
  const progress = plan.progress;
  const [stuckModal, setStuckModal] = useState<string | null>(null);
  const [stuckDesc, setStuckDesc] = useState('');
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Topological sort
  const sorted = topologicalSort(nodes, edges);
  const isLocked = (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return false;
    const prereqs = edges.filter(e => e.target === nodeId);
    return prereqs.some(p => !progress.completedNodes.includes(p.source));
  };

  const handleToggle = (nodeId: string) => {
    if (isLocked(nodeId)) return;
    const completed = progress.completedNodes.includes(nodeId)
      ? progress.completedNodes.filter(id => id !== nodeId)
      : [...progress.completedNodes, nodeId];
    updateProgress(completed, nodeId, progress.stuckNodes);
  };

  const handleForceUnlock = (nodeId: string) => {
    if (confirm('确定要强制解锁此节点吗？建议按顺序学习以获得最佳效果。')) {
      // Allow by not checking prerequisites
      const completed = [...progress.completedNodes, nodeId];
      updateProgress(completed, nodeId, progress.stuckNodes);
    }
  };

  const handleStuckSubmit = async () => {
    if (!stuckModal || !stuckDesc.trim()) return;
    await markStuck(stuckModal, stuckDesc);
    setStuckModal(null);
    setStuckDesc('');
  };

  // Mobile: vertical list; Desktop: graph-like layout

  return (
    <div>
      {isMobile ? (
        <div className="space-y-2">
          {sorted.map((node, idx) => {
            const locked = isLocked(node.id);
            const completed = progress.completedNodes.includes(node.id);
            const isStuck = progress.stuckNodes.includes(node.id);
            const isCurrent = progress.currentNode === node.id;

            return (
              <div key={node.id} className={`border rounded-lg p-3 ${locked ? 'opacity-50' : ''} ${isCurrent ? 'ring-2 ring-primary' : ''}`}>
                <div className="flex items-center gap-3">
                  <button onClick={() => !locked ? handleToggle(node.id) : handleForceUnlock(node.id)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm flex-shrink-0 ${
                      completed ? 'bg-emerald-500 text-white' : locked ? 'bg-muted' : 'bg-primary text-primary-foreground'
                    }`}>
                    {completed ? '✓' : isStuck ? '🆘' : locked ? '🔒' : isCurrent ? '▶' : idx + 1}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{node.label}</p>
                    <p className="text-xs text-muted-foreground">{node.description} · {node.estimatedMinutes} 分钟</p>
                  </div>
                  <button onClick={() => setStuckModal(node.id)} className="text-xs text-muted-foreground hover:text-destructive">🚩</button>
                </div>
                {locked && (
                  <button onClick={() => handleForceUnlock(node.id)} className="text-xs text-primary mt-1 ml-11">强制解锁</button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-1">
          {sorted.map((node, idx) => {
            const locked = isLocked(node.id);
            const completed = progress.completedNodes.includes(node.id);
            const isStuck = progress.stuckNodes.includes(node.id);
            const isCurrent = progress.currentNode === node.id;

            return (
              <div key={node.id}>
                <div className={`flex items-center gap-3 py-2 ${locked ? 'opacity-50' : ''} ${isCurrent ? 'bg-primary/5 rounded-lg px-2 -mx-2' : ''}`}>
                  <button onClick={() => !locked ? handleToggle(node.id) : handleForceUnlock(node.id)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs flex-shrink-0 ${
                      completed ? 'bg-emerald-500 text-white' : locked ? 'bg-muted' : 'bg-primary text-primary-foreground'
                    }`}>
                    {completed ? '✓' : isStuck ? '🆘' : locked ? '🔒' : isCurrent ? '▶' : idx + 1}
                  </button>
                  <div className="flex-1 min-w-0">
                    <span className="font-medium text-sm">{node.label}</span>
                    <span className="text-xs text-muted-foreground ml-2">
                      {node.estimatedMinutes} 分钟 · {node.type === 'concept' ? '📖 概念' : node.type === 'skill' ? '🛠️ 技能' : '📦 资源'}
                    </span>
                    {isCurrent && <span className="text-xs text-primary ml-2">← 当前</span>}
                  </div>
                  <button onClick={() => setStuckModal(node.id)} className="text-xs hover:text-destructive opacity-30 hover:opacity-100">🚩</button>
                </div>
                {idx < sorted.length - 1 && (
                  <div className={`ml-11 border-l-2 h-3 ${completed ? 'border-emerald-300' : 'border-muted'}`} />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Stuck modal */}
      {stuckModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setStuckModal(null)}>
          <div className="bg-background rounded-xl p-6 max-w-sm mx-4 w-full" onClick={e => e.stopPropagation()}>
            <h3 className="font-semibold mb-2">标记卡点</h3>
            <p className="text-sm text-muted-foreground mb-3">描述一下你在哪个地方卡住了？</p>
            <textarea value={stuckDesc} onChange={e => setStuckDesc(e.target.value)}
              className="w-full border rounded-lg p-3 text-sm min-h-[80px]" placeholder="比如：和差化积公式不知道什么时候用..." />
            <div className="flex gap-2 mt-3">
              <button onClick={() => setStuckModal(null)} className="flex-1 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={handleStuckSubmit} className="flex-1 py-2 bg-primary text-primary-foreground rounded-lg text-sm">提交</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function topologicalSort(nodes: PlanNode[], edges: { source: string; target: string }[]): PlanNode[] {
  const inDegree: Record<string, number> = {};
  const adj: Record<string, string[]> = {};
  nodes.forEach(n => { inDegree[n.id] = 0; adj[n.id] = []; });
  edges.forEach(e => {
    adj[e.source]?.push(e.target);
    if (inDegree[e.target] !== undefined) inDegree[e.target]++;
  });
  const queue = Object.keys(inDegree).filter(id => inDegree[id] === 0);
  const result: PlanNode[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    const node = nodes.find(n => n.id === id);
    if (node) result.push(node);
    adj[id].forEach(next => { inDegree[next]--; if (inDegree[next] === 0) queue.push(next); });
  }
  return result;
}
```

- [ ] **Step 3: Write WeeklyPlanTab.tsx**

```tsx
import type { LearningPlan } from '@/types';

export function WeeklyPlanTab({ plan }: { plan: LearningPlan }) {
  return (
    <div className="space-y-6">
      {plan.weeklyPlan.map((week) => (
        <div key={week.week} className="border rounded-xl p-4">
          <h3 className="font-semibold mb-3">
            第 {week.week} 周 · <span className="text-primary">{week.theme}</span>
          </h3>
          <div className="space-y-2">
            {week.tasks.map((task, i) => (
              <div key={i} className="flex items-center gap-3 bg-muted/30 rounded-lg p-3">
                <span className="text-xs font-medium bg-muted px-2 py-1 rounded min-w-[40px] text-center">{task.day}</span>
                <span className="text-sm flex-1">{task.activity}</span>
                <span className="text-xs text-muted-foreground">{task.duration} 分钟</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Write ResourcesTab.tsx**

```tsx
import { Link } from 'react-router-dom';
import type { LearningPlan } from '@/types';

const TYPE_LABELS: Record<string, string> = {
  knowledge: '知无涯',
  community: '社区',
  collaboration: '协作',
  news: '资讯',
};

export function ResourcesTab({ plan }: { plan: LearningPlan }) {
  return (
    <div className="space-y-3">
      {plan.resources.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-8">暂无推荐资源</p>
      )}
      {plan.resources.map((res, i) => (
        <Link key={i} to={`/${res.contentType}/${res.contentId}`} className="block border rounded-xl p-4 hover:bg-muted/30 transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h4 className="font-medium text-sm truncate">{res.title}</h4>
              <p className="text-xs text-muted-foreground mt-1">{res.reason}</p>
            </div>
            <span className="text-xs bg-muted px-2 py-0.5 rounded whitespace-nowrap">
              {TYPE_LABELS[res.contentType] || res.contentType}
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Write PlanCard.tsx**

```tsx
import { Link } from 'react-router-dom';
import type { LearningPlan } from '@/types';

export function PlanCard({ plan }: { plan: LearningPlan }) {
  const totalNodes = plan.knowledgeRoute.nodes.length;
  const completedNodes = plan.progress.completedNodes.length;
  const progressPct = totalNodes > 0 ? Math.round((completedNodes / totalNodes) * 100) : 0;

  return (
    <Link to={`/learning-planner?planId=${plan.id}`} className="block border rounded-xl p-5 hover:bg-muted/30 transition-colors">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold">{plan.title || `${plan.subject}学习计划`}</h3>
          <p className="text-xs text-muted-foreground mt-1">{plan.grade} · {plan.subject} · {plan.diagnosisReport?.estimatedWeeks || '?'} 周</p>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full ${
          plan.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
          plan.status === 'completed' ? 'bg-blue-100 text-blue-700' :
          'bg-muted text-muted-foreground'
        }`}>
          {plan.status === 'active' ? '进行中' : plan.status === 'completed' ? '已完成' : '草稿'}
        </span>
      </div>
      {/* Progress bar */}
      <div className="w-full bg-muted rounded-full h-2 mb-2">
        <div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">
        {completedNodes} / {totalNodes} 节点完成 ({progressPct}%)
      </p>
    </Link>
  );
}
```

- [ ] **Step 6: Write PlanView.tsx**

```tsx
import { useState } from 'react';
import type { LearningPlan } from '@/types';
import { usePlanStore } from '@/store/plannerStore';
import { KnowledgeRouteTab } from './KnowledgeRouteTab';
import { WeeklyPlanTab } from './WeeklyPlanTab';
import { ResourcesTab } from './ResourcesTab';

const TABS = [
  { key: 'route', label: '🗺️ 知识路线图' },
  { key: 'weekly', label: '📅 周计划' },
  { key: 'resources', label: '📦 推荐资源' },
];

export function PlanView({ plan }: { plan: LearningPlan }) {
  const { adjustPlan, planGenerating } = usePlanStore();
  const [tab, setTab] = useState('route');
  const [showAdjust, setShowAdjust] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [preserveProgress, setPreserveProgress] = useState(true);

  const handleAdjust = async () => {
    if (!feedback.trim()) return;
    try {
      await adjustPlan(feedback, preserveProgress);
      setShowAdjust(false);
      setFeedback('');
    } catch {}
  };

  const currentScore = plan.currentScore ? Math.round((plan.currentScore.score / plan.currentScore.fullMark) * 100) : '?';
  const targetScore = plan.targetScore && plan.currentScore ? Math.round((plan.targetScore / plan.currentScore.fullMark) * 100) : '?';

  return (
    <div className="max-w-2xl mx-auto">
      {/* Plan header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <p className="text-xs text-muted-foreground">{plan.grade} · {plan.subject} · 预计 {plan.diagnosisReport?.estimatedWeeks || '?'} 周</p>
          <h2 className="text-2xl font-bold mt-1">{plan.title || `${plan.subject}学习计划`}</h2>
          <div className="flex gap-2 mt-2">
            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded">当前 {currentScore}%</span>
            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">目标 {targetScore}%</span>
          </div>
        </div>
        <button onClick={() => setShowAdjust(true)} className="text-xs border px-3 py-1.5 rounded-lg hover:bg-muted">
          🔄 调整计划
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b mb-6">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'route' && <KnowledgeRouteTab plan={plan} />}
      {tab === 'weekly' && <WeeklyPlanTab plan={plan} />}
      {tab === 'resources' && <ResourcesTab plan={plan} />}

      {/* Adjust modal */}
      {showAdjust && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowAdjust(false)}>
          <div className="bg-background rounded-xl p-6 max-w-sm mx-4 w-full" onClick={e => e.stopPropagation()}>
            <h3 className="font-semibold mb-2">调整学习计划</h3>
            <p className="text-sm text-muted-foreground mb-3">描述你想调整的地方，AI 会重新生成计划</p>
            <textarea value={feedback} onChange={e => setFeedback(e.target.value)}
              className="w-full border rounded-lg p-3 text-sm min-h-[80px]" placeholder="比如：周计划时间太紧..." />
            <label className="flex items-center gap-2 mt-2 text-sm">
              <input type="checkbox" checked={preserveProgress} onChange={e => setPreserveProgress(e.target.checked)} />
              保留已完成节点的进度
            </label>
            {!preserveProgress && <p className="text-xs text-destructive mt-1">调整计划将重置进度，是否继续？</p>}
            <div className="flex gap-2 mt-3">
              <button onClick={() => setShowAdjust(false)} className="flex-1 py-2 border rounded-lg text-sm">取消</button>
              <button onClick={handleAdjust} disabled={planGenerating || !feedback.trim()}
                className="flex-1 py-2 bg-primary text-primary-foreground rounded-lg text-sm disabled:opacity-50">
                {planGenerating ? '调整中...' : '提交调整'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 7: Commit**

```bash
git add src/components/planner/DiagnosisSummary.tsx src/components/planner/PlanView.tsx src/components/planner/KnowledgeRouteTab.tsx src/components/planner/WeeklyPlanTab.tsx src/components/planner/ResourcesTab.tsx src/components/planner/PlanCard.tsx
git commit -m "feat: add remaining planner UI components (DiagnosisSummary, PlanView + 3 tabs, PlanCard)"
```

---

### Task 12: PlannerWizard & LearningPlannerPage

**Files:**
- Create: `src/components/planner/PlannerWizard.tsx`
- Create: `src/pages/LearningPlannerPage.tsx`

- [ ] **Step 1: Write PlannerWizard.tsx**

```tsx
import { useWizardStore, useDiagnosisStore, usePlanStore } from '@/store/plannerStore';
import { ProfileForm } from './ProfileForm';
import { DiagnosisChat } from './DiagnosisChat';
import { DiagnosisSummary } from './DiagnosisSummary';
import { PlanView } from './PlanView';

const STEPS = ['基本信息', 'AI 诊断', '确认诊断', '学习计划'];

export function PlannerWizard() {
  const step = useWizardStore(s => s.step);
  const { diagnosisReport, sessionId } = useDiagnosisStore();
  const { currentPlan } = usePlanStore();

  // If we have a plan, show it directly
  if (step === 4 && currentPlan) {
    return <PlanView plan={currentPlan} />;
  }

  return (
    <div>
      {/* Progress bar */}
      <div className="flex gap-2 mb-8">
        {STEPS.map((label, i) => {
          const stepNum = i + 1;
          const isActive = step === stepNum;
          const isDone = step > stepNum;
          return (
            <div key={i} className="flex-1">
              <div className={`text-center py-2 rounded-lg text-xs font-medium transition-colors ${
                isActive ? 'bg-primary text-primary-foreground' :
                isDone ? 'bg-emerald-500 text-white' :
                'bg-muted text-muted-foreground'
              }`}>
                {isDone ? '✓' : `①${stepNum === 1 ? '' : stepNum === 2 ? '' : stepNum === 3 ? '' : ''}`} {label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Step content */}
      <div className="mt-6">
        {step === 1 && <ProfileForm />}
        {step === 2 && <DiagnosisChat />}
        {step === 3 && diagnosisReport && <DiagnosisSummary />}
        {step === 4 && !currentPlan && (
          <div className="text-center py-12">
            <p className="text-muted-foreground">计划尚未生成，请先完成诊断。</p>
            <button onClick={() => useWizardStore.getState().setStep(2)} className="mt-4 text-primary underline">返回诊断</button>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write LearningPlannerPage.tsx**

```tsx
import { useEffect, useState } from 'react';
import { useWizardStore, usePlanStore } from '@/store/plannerStore';
import { PlannerWizard } from '@/components/planner/PlannerWizard';
import { PlanCard } from '@/components/planner/PlanCard';
import { useSearchParams } from 'react-router-dom';

export default function LearningPlannerPage() {
  const { setStep } = useWizardStore();
  const { plans, fetchPlans, currentPlan } = usePlanStore();
  const [searchParams] = useSearchParams();
  const [showWizard, setShowWizard] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans().finally(() => setLoading(false));
  }, []);

  // If planId in URL, find that plan and show it directly
  useEffect(() => {
    const planId = searchParams.get('planId');
    if (planId && plans.length > 0) {
      const plan = plans.find(p => p.id === planId);
      if (plan) {
        usePlanStore.setState({ currentPlan: plan });
        setStep(4);
        setShowWizard(true);
      }
    }
  }, [searchParams, plans]);

  const handleNewPlan = () => {
    setStep(1);
    setShowWizard(true);
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="h-32 bg-muted rounded-xl" />
          <div className="h-32 bg-muted rounded-xl" />
        </div>
      </div>
    );
  }

  if (showWizard) {
    return (
      <div className="max-w-2xl mx-auto py-8">
        <PlannerWizard />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">我的学习计划</h1>
          <p className="text-sm text-muted-foreground mt-1">AI 驱动的个性化学习规划</p>
        </div>
        <button onClick={handleNewPlan}
          className="bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium">
          + 新建学习计划
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-5xl mb-4">📋</div>
          <h2 className="text-xl font-semibold mb-2">还没有学习计划</h2>
          <p className="text-muted-foreground mb-6">让 AI 帮你诊断薄弱点，生成个性化的学习方案</p>
          <button onClick={handleNewPlan}
            className="bg-primary text-primary-foreground px-6 py-3 rounded-xl font-medium">
            创建我的第一个学习计划
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {plans.filter(p => p.status !== 'archived').map(plan => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add src/components/planner/PlannerWizard.tsx src/pages/LearningPlannerPage.tsx
git commit -m "feat: add PlannerWizard container and LearningPlannerPage"
```

---

### Task 13: Route & Navigation Registration

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/layout/Header.tsx`

- [ ] **Step 1: Add route to App.tsx**

在 `src/App.tsx` 中，在其他页面路由旁边添加：

```typescript
import LearningPlannerPage from '@/pages/LearningPlannerPage';
// 在 AppLayout 的 <Routes> 内添加:
<Route path="/learning-planner" element={<PageErrorBoundary><LearningPlannerPage /></PageErrorBoundary>} />
```

- [ ] **Step 2: Add nav link to Header.tsx**

在 `src/components/layout/Header.tsx` 的 AI 下拉菜单（`AI_DROPDOWN_ITEMS` 或类似常量）中添加：

```typescript
{ path: '/learning-planner', label: '学习规划', icon: '...', desc: 'AI个性化的学习方案' },
```

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx src/components/layout/Header.tsx
git commit -m "feat: register /learning-planner route and nav link"
```

---

### Task 14: Integration Tests

**Files:**
- Create: `server/src/__tests__/planner.test.ts`

- [ ] **Step 1: Write basic integration tests**

创建 `server/src/__tests__/planner.test.ts`：

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { pool } from '../db/pool.js';

// These tests require a running database and authenticated user
// Run with: npx vitest run server/src/__tests__/planner.test.ts

describe('Planner Service', () => {
  let testUserId: string;

  beforeAll(async () => {
    // Create test user if not exists
    const user = await pool.query(
      `INSERT INTO users (username, email, password_hash, role)
       VALUES ('planner_test', 'planner_test@test.com', 'hash', 'user')
       ON CONFLICT (username) DO UPDATE SET username = 'planner_test'
       RETURNING id`
    );
    testUserId = user.rows[0].id;
  });

  afterAll(async () => {
    await pool.query('DELETE FROM planner_diagnosis_sessions WHERE user_id = $1', [testUserId]);
    await pool.query('DELETE FROM learning_plans WHERE user_id = $1', [testUserId]);
    await pool.query('DELETE FROM users WHERE id = $1', [testUserId]);
    await pool.end();
  });

  it('should create a diagnosis session', async () => {
    const { startDiagnosis } = await import('../services/ai/plannerService.js');
    const result = await startDiagnosis({
      userId: testUserId,
      grade: '高二',
      subject: '数学',
      currentScore: { score: 85, fullMark: 150 },
      targetScore: 115,
      textbookVersion: '人教版',
    });
    expect(result.sessionId).toBeDefined();
    expect(result.stage).toBe('open');
    expect(result.message).toBeTruthy();
    expect(result.options).toBeInstanceOf(Array);
  });

  it('should continue diagnosis', async () => {
    const { startDiagnosis, continueDiagnosis } = await import('../services/ai/plannerService.js');
    const session = await startDiagnosis({
      userId: testUserId,
      grade: '高二',
      subject: '数学',
      currentScore: { score: 85, fullMark: 150 },
      targetScore: 115,
      textbookVersion: '人教版',
    });
    const result = await continueDiagnosis(session.sessionId, '三角函数不会');
    expect(result.stage).toBeDefined();
    expect(result.message).toBeTruthy();
  });

  it('should summarize diagnosis after rounds', async () => {
    const { startDiagnosis, continueDiagnosis, summarizeDiagnosis } = await import('../services/ai/plannerService.js');
    const session = await startDiagnosis({
      userId: testUserId,
      grade: '高二',
      subject: '数学',
      currentScore: { score: 85, fullMark: 150 },
      targetScore: 115,
      textbookVersion: '人教版',
    });
    await continueDiagnosis(session.sessionId, '三角函数');
    const result = await summarizeDiagnosis(session.sessionId);
    expect(result.diagnosis).toBeDefined();
    expect(result.diagnosis.confidence).toBeGreaterThan(0);
  });

  it('should create and delete a plan', async () => {
    const { startDiagnosis, continueDiagnosis, generatePlan, getPlans, deletePlan } = await import('../services/ai/plannerService.js');
    const session = await startDiagnosis({
      userId: testUserId,
      grade: '高二',
      subject: '数学',
      currentScore: { score: 85, fullMark: 150 },
      targetScore: 115,
      textbookVersion: '人教版',
    });
    await continueDiagnosis(session.sessionId, '三角函数恒等变换');
    await continueDiagnosis(session.sessionId, '看到题没思路');
    await continueDiagnosis(session.sessionId, '上课懂做题废');

    const { plan } = await generatePlan(session.sessionId, testUserId);
    expect(plan.id).toBeDefined();
    expect(plan.knowledgeRoute.nodes.length).toBeGreaterThan(0);

    await deletePlan(plan.id, testUserId);
    const { plans } = await getPlans(testUserId);
    expect(plans.every((p: any) => p.id !== plan.id || p.status === 'archived')).toBe(true);
  });

  it('should preserve progress on adjust', async () => {
    const { startDiagnosis, continueDiagnosis, generatePlan, updateProgress, adjustPlan } = await import('../services/ai/plannerService.js');
    const session = await startDiagnosis({
      userId: testUserId,
      grade: '高二',
      subject: '数学',
      currentScore: { score: 85, fullMark: 150 },
      targetScore: 115,
      textbookVersion: '人教版',
    });
    await continueDiagnosis(session.sessionId, '三角函数恒等变换');
    await continueDiagnosis(session.sessionId, '看到题没思路');
    await continueDiagnosis(session.sessionId, '上课懂做题废');

    const { plan } = await generatePlan(session.sessionId, testUserId);
    const nodeId = plan.knowledgeRoute.nodes[0].id;

    await updateProgress(plan.id, testUserId, {
      completedNodes: [nodeId],
      currentNode: plan.knowledgeRoute.nodes[1]?.id,
      stuckNodes: [],
    });

    const { plan: adjusted } = await adjustPlan(plan.id, testUserId, '时间太紧', true);
    // If the same node exists in new plan, its completion should be preserved
    const newNodeIds = adjusted.knowledgeRoute.nodes.map((n: any) => n.id);
    if (newNodeIds.includes(nodeId)) {
      expect(adjusted.progress.completedNodes).toContain(nodeId);
    }
  });
});
```

- [ ] **Step 2: Run tests**

```bash
cd d:/jiajiao && npx vitest run server/src/__tests__/planner.test.ts
```

- [ ] **Step 3: Commit**

```bash
git add server/src/__tests__/planner.test.ts
git commit -m "test: add integration tests for planner service"
```

---

### Task 15: Final Verification

- [ ] **Step 1: Start both servers**

```bash
# Terminal 1
cd d:/jiajiao && npm run dev:server

# Terminal 2
cd d:/jiajiao && npm run dev
```

- [ ] **Step 2: Verify mock mode works**

Visit `http://localhost:5173/learning-planner` (ensure MSW is enabled — set `VITE_USE_REAL_API` to false). You should see:
1. Empty state with "创建我的第一个学习计划" button
2. Click → ProfileForm appears
3. Fill form → submit → DiagnosisChat loads with AI message and options
4. Click through options → diagnosis continues (mock 4 rounds)
5. After stage=done → DiagnosisSummary appears
6. Click "确认生成" → PlanView appears with 3 tabs
7. Tabs work: route / weekly / resources render content

- [ ] **Step 3: Verify error states**

In mock mode, test:
1. Submit empty form → validation error shown
2. Click "跳过" → sends "跳过" as answer
3. Click "重新开始" → returns to Step 1
4. Narrow browser to <768px → mobile layout renders correctly

- [ ] **Step 4: Verify real API mode (if LLM available)**

Set `VITE_USE_REAL_API=true`. Go through the full flow from profile form to plan view. Verify:
1. Real LLM responses in diagnosis chat
2. Diagnosis summary has meaningful content
3. Generated plan has realistic nodes/edges/tasks/resources
4. Progress toggling works
5. Stuck marking works

- [ ] **Step 5: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix: final adjustments from verification run"
```
