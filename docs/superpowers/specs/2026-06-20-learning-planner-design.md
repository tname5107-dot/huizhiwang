# AI 学习规划向导 — 设计规格

> 2026-06-20 · 状态：已修订（v1.1，吸收两份评审报告反馈） · 下一阶段：实现计划

## 1. 概述

### 1.1 目标

将汇知网的 AI 功能从「被动问答」升级为「主动规划」——学生输入自己的学习情况（年级、科目、成绩），AI 通过多轮诊断对话精准定位知识薄弱点，最终生成一份包含**知识路线图 + 周计划 + 平台资源推荐**的完整学习方案。

### 1.2 核心场景

> "我高二，数学 85 分（满分 150），目标是 115 分，三角函数总卡住。"

AI 先诊断 → 定位到「三角恒等变换缺乏解题策略 + 畏难情绪」→ 生成 3 周突破计划。

### 1.3 与现有系统关系

- **独立子系统**：新建 `/learning-planner` 页面，不修改现有学习路径
- **零冲突**：`learning_plans` 新表，`planner_diagnosis_sessions` 新表
- **可后续整合**：未来可将 `learning_paths` 作为计划的「知识路线图」子视图

---

## 2. 架构

### 2.1 前端路由

```
/learning-planner → LearningPlannerPage
  └── PlannerWizard
      ├── Step1: ProfileForm          (收集基本信息)
      ├── Step2: DiagnosisChat        (AI 多轮诊断对话)
      ├── Step3: DiagnosisSummary     (诊断确认)
      └── Step4: PlanView             (展示完整计划)
          ├── KnowledgeRouteTab       (知识路线图)
          ├── WeeklyPlanTab           (周计划)
          └── ResourcesTab            (平台资源推荐)
```

### 2.2 后端路由

```
POST   /api/planner/diagnosis/start      → 启动诊断会话（含会话复用）
POST   /api/planner/diagnosis/continue   → 继续诊断对话
POST   /api/planner/diagnosis/summarize  → 生成诊断摘要
POST   /api/planner/generate-plan        → 生成完整学习计划（事务保护）
GET    /api/planner/plans                → 我的计划列表（分页+筛选）
GET    /api/planner/plans/:id            → 计划详情
POST   /api/planner/plans/:id/adjust     → 调整计划（保留进度选项）
PATCH  /api/planner/plans/:id/progress   → 更新节点完成状态（全量替换）
DELETE /api/planner/plans/:id            → 软删除计划
POST   /api/planner/plans/:id/stuck      → 标记卡点，获取微调建议
```

所有端点需 `authenticate` 中间件。LLM 写端点（diagnosis/start, diagnosis/continue, diagnosis/summarize, generate-plan, adjust, stuck）额外需要 Rate Limiting。

### 2.3 Rate Limiting

| 端点 | 限制 | 原因 |
|------|------|------|
| `POST /diagnosis/start` | 每用户每小时 5 次 | 防止恶意创建会话 |
| `POST /generate-plan` | 每用户每天 3 次 | LLM 调用成本高 |
| `POST /plans/:id/adjust` | 每用户每天 5 次 | 允许适度调整 |
| `POST /plans/:id/stuck` | 每用户每小时 10 次 | 卡点咨询较轻量 |

使用 `express-rate-limit` + 内存/Redis store 实现。

### 2.4 新增文件清单

| 文件 | 类型 | 描述 |
|------|------|------|
| `server/sql/033_learning_plans.sql` | 迁移 | 建表 + 触发器 + 索引 |
| `server/src/routes/planner.ts` | 路由 | 8 个端点 + Rate Limiting |
| `server/src/services/ai/plannerService.ts` | 服务 | 诊断+计划生成+知识图谱查询 |
| `server/src/validators/planner.ts` | 验证 | Zod schema（profile, answer, feedback 等） |
| `src/pages/LearningPlannerPage.tsx` | 页面 | 规划向导容器 |
| `src/components/planner/PlannerWizard.tsx` | 组件 | 4步向导 |
| `src/components/planner/ProfileForm.tsx` | 组件 | Step1: 表单 + Zod 前端校验 |
| `src/components/planner/DiagnosisChat.tsx` | 组件 | Step2: 诊断对话（含重置/恢复） |
| `src/components/planner/DiagnosisSummary.tsx` | 组件 | Step3: 诊断确认 + 置信度展示 |
| `src/components/planner/PlanView.tsx` | 组件 | Step4: 计划展示（含移动端适配） |
| `src/components/planner/KnowledgeRouteTab.tsx` | 组件 | 知识路线图 Tab（含卡点标记） |
| `src/components/planner/WeeklyPlanTab.tsx` | 组件 | 周计划 Tab |
| `src/components/planner/ResourcesTab.tsx` | 组件 | 资源推荐 Tab |
| `src/store/plannerStore.ts` | Store | 状态管理（diagnosis/plan/wizard 三域） |
| `src/types/content.ts` | 类型 | 新增 Planner 相关类型 |
| `src/mocks/handlers/planner.ts` | Mock | 8 个端点的 MSW handler |
| `src/mocks/data.ts` | Mock | 新增 mockPlans 数据 |

---

## 3. 数据库

### 3.1 迁移 033

```sql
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
  current_score JSONB,          -- {score, fullMark} —— percent 由查询动态计算
  target_score INTEGER,
  available_time JSONB,         -- ["weekday_evening", "weekend"]
  learning_style VARCHAR(20),
  diagnosis_report JSONB,       -- {surface, rootCause, keyObstacle, weakPoints, strengths, planGoals, estimatedWeeks, confidence}
  plan_content JSONB,           -- 不可变部分：{nodes, edges, weeklyTasks, resources}
  progress JSONB DEFAULT '{}',  -- 可变部分：{completedNodes: [], currentNode: null, stuckNodes: []}
  progress_history JSONB DEFAULT '[]', -- [{adjustedAt, snapshot}] 调整时保留的旧进度
  status VARCHAR(20) DEFAULT 'draft',  -- draft | active | completed | archived
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_learning_plans_user ON learning_plans(user_id);
CREATE INDEX idx_learning_plans_status ON learning_plans(status);
CREATE INDEX idx_learning_plans_subject ON learning_plans(subject);
-- JSONB GIN 索引（预留：按薄弱点或内容搜索）
CREATE INDEX idx_learning_plans_diagnosis ON learning_plans USING GIN (diagnosis_report);
CREATE INDEX idx_learning_plans_content ON learning_plans USING GIN (plan_content);

CREATE TRIGGER update_learning_plans_updated_at
    BEFORE UPDATE ON learning_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 诊断会话表（含完整对话历史）
CREATE TABLE IF NOT EXISTS planner_diagnosis_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES learning_plans(id) ON DELETE SET NULL,
  profile_snapshot JSONB,       -- 表单提交时的 profile 快照
  messages JSONB DEFAULT '[]',  -- [{role, content, options, stage}]，单条 content ≤ 500 字
  diagnosis_stage VARCHAR(10) DEFAULT 'open',  -- open|module|ability|habit|done
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_diag_sessions_user ON planner_diagnosis_sessions(user_id);
CREATE INDEX idx_diag_sessions_plan ON planner_diagnosis_sessions(plan_id);
CREATE INDEX idx_diag_sessions_user_subject ON planner_diagnosis_sessions(user_id, (profile_snapshot->>'subject'));

CREATE TRIGGER update_diag_sessions_updated_at
    BEFORE UPDATE ON planner_diagnosis_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### 3.2 关键设计决策

- **plan_content 与 progress 分离**：`plan_content` 存不可变的结构数据（路线图、周任务、资源），`progress` 存可变的进度状态。调整计划时只替换 `plan_content`，`progress` 中仍存在的节点保留状态。
- **progress_history**：每次调整计划时，旧进度快照追加到此数组，便于回溯。
- **percent 动态计算**：`current_score` 只存 `{score, fullMark}`，百分比在查询时计算，避免存储冗余数据。
- **confidence 字段**：`diagnosis_report.confidence` 为 0-1 的浮点数，反映 AI 对诊断结果的置信度。
- **会话复用**：后端检查同一用户 10 分钟内对同学科是否存在未完成会话（stage != 'done'），若存在则复用。

---

## 4. AI Prompt 设计

### 4.1 诊断 System Prompt

```
你是一位经验丰富的学习诊断专家。像一位耐心的导师，用"我们一起来找找看"的同盟式语气。

## 四层追问法（含刚性切换条件）

### 层级 1 — open（破题词）
- 目标：用一个开放但聚焦的问题引导学生说出具体困难
- 触发条件：当前是第一轮对话（无学生回复）
- 示例："在你看来，目前最让你头疼的是哪个具体板块？"
- 进入下一层的条件：学生的回答中提到了至少一个具体的知识模块（如"函数""几何"）

### 层级 2 — module（模块→知识点定位）
- 目标：将模糊的"我不会X"细化为具体子知识点
- 触发条件：学生回答指明了某个知识模块但可细分为 2+ 个子知识点
- ⚠️ 刚性规则：当学生提到的知识点可以拆分为至少 2 个更细的子知识点时，必须停留在 module 层继续追问。例如"三角函数"可拆为"弧度制/诱导公式/恒等变换/图像性质"，必须追问到具体的那个子知识点。
- 每次只问一个维度，给出 2-3 个快捷选项
- 进入下一层的条件：学生明确指出了具体子知识点（如"三角恒等变换""和差化积"），而非模糊模块名
- ⚠️ 如果学生连续 2 轮回答仍然模糊，提供引导"我们暂时把范围缩到XX，先从这里突破好吗？"后强制进入 ability 层

### 层级 3 — ability（知识点→能力漏洞）
- 目标：定位根本原因——概念不清？方法不会？计算薄弱？
- 触发条件：学生已明确指出具体知识点困难（如"三角恒等变换"级别的精度）
- ⚠️ 刚性规则：只有当学生的回答中包含具体子知识点名称时，才能从 module 进入 ability。如果学生只说"公式记不住"，这仍属于 ability 层的"概念不清"子问题，不要跳到 habit 层。
- 示例："你通常是在哪一步卡住？公式记混了？还是看到题目没思路？"
- 进入下一层的条件：已明确根本原因（概念/方法/计算 之一）

### 层级 4 — habit（问题→场景与习惯）
- 目标：了解学习习惯和心态，决定计划的可执行性
- 触发条件：能力漏洞已定位，需要了解行为模式
- 提供 A/B/C 选项：A=上课懂做题废 B=综合题混乱 C=畏难情绪
- ⚠️ 禁止跳跃：如果学生只是说了"公式记不住"，这仍然是 ability 层的问题（概念不清），不要跳到 habit 层。只有当根本原因已明确时才能进入 habit。

## 进入 done 的判定
当能完整回答以下三问时，设 stage 为 "done"：
1. 学生卡在哪个具体知识点？（精确到章节级别，如"三角恒等变换中的和差化积"）
2. 卡住的根本原因是什么？（概念不清/方法不会/计算薄弱/心态问题 之明确的一种）
3. 学生的学习场景是什么？（听课/作业/考试/心态 之明确的场景）

如果任一问题无法回答，继续在当前层或回退到上一层追问。

## 输出格式要求
⚠️ 只输出一个 JSON 对象，不要包含任何 Markdown 代码块标记（```json），不要额外解释。
每轮输出：

{
  "message": "AI追问内容（200字以内）",
  "stage": "open|module|ability|habit|done",
  "options": ["选项A", "选项B", "选项C"],
  "diagnosisSoFar": {
    "surface": "表面问题（open 阶段为 null，渐进填充，不编造）",
    "rootCause": "深层原因（module 阶段为 null）",
    "keyObstacle": "关键障碍（ability 阶段为 null）"
  }
}

## ⚠️ diagnosisSoFar 渐进填充规则
- open 阶段：surface/rootCause/keyObstacle 均应为 null
- module 阶段：surface 可填，rootCause/keyObstacle 应为 null
- ability 阶段：surface/rootCause 可填，keyObstacle 应为 null
- habit 阶段：三字段均可填
- done 阶段：三字段必须填满
- 永远不编造信息——哪个字段还不确定，就设为 null

## 注意事项
- 永远不在第一轮给出超过一个问题
- 每次追问不超过 200 字，保持聚焦
- 使用"我们"而非"你"，避免审问感
- 如果学生跳过或说"不知道"，降低一层粒度继续问
- 允许学生跳过整个层级（如直接说"我不想聊习惯"），跳过时设对应字段为 null
```

### 4.2 计划生成 Prompt 概述

第二个 LLM 调用，注入：
1. 完整的诊断报告（diagnosis_report，含 confidence）
2. 知识图谱查询结果（knowledge_edges + 相关内容）
3. 用户画像（分数、可用时间、教材版本、学习风格）

输出结构化 JSON：
```json
{
  "title": "3周突破三角函数",
  "nodes": [
    {
      "id": "n1",
      "label": "弧度制与任意角",
      "type": "concept|skill|resource",
      "description": "...",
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
      "theme": "重建三角基础",
      "tasks": [
        { "day": "周一", "duration": 60, "nodeId": "n1", "activity": "..." }
      ]
    }
  ],
  "resources": [
    { "contentId": 123, "title": "...", "contentType": "knowledge", "reason": "..." }
  ]
}
```

**约束条件（注入 Prompt）**：
- **难度公式**：当前百分制分数 X，目标 Y，单个知识点建议时间 Z = min(480, max(30, (Y - X) × 8)) 分钟
- **优先级排序**：如果诊断出多个薄弱点，LLM 先按"基础性+紧迫性"排序，3 周内集中攻克前 2-3 个
- **时间匹配**：总周时 = availableTime 对应的小时数 × 0.7（预留缓冲）
- **资源上限**：最多推荐 5 个平台资源，每个附推荐理由
- **节点数**：5-15 个知识节点，每个含 estimatedMinutes (30-480)
- **path_node_id**：预留字段，当前填 null。未来可关联 learning_paths 表中的节点 ID
```

### 4.3 对话轮次控制

- 最少 3 轮（学生跳过部分追问时）
- 典型 5-6 轮（完整四层追问）
- 最大 8 轮（强制触发 summarize）

### 4.4 后端 JSON 解析鲁棒性

LLM 返回文本的处理流程：
1. 去除首尾空白
2. 尝试匹配并移除 ` ```json ` 和 ` ``` ` 包裹（LLM 可能忽略"不要 Markdown"指令）
3. JSON.parse()
4. 解析失败 → 记录原始返回到日志 → 重试（最多 3 次，指数退避 1s→2s→4s）
5. 3 次均失败 → 降级为通用追问（"能再具体说说你的困难吗？"）
6. 计划生成 3 次均失败 → 返回基于规则的通用计划模板（按年级+科目预设）

---

## 5. API 契约

### 5.1 POST /api/planner/diagnosis/start

```
Request:
{
  "profile": {
    "grade": "高二",
    "subject": "数学",
    "currentScore": { "score": 85, "fullMark": 150 },
    "targetScore": 115,
    "textbookVersion": "人教版",
    "availableTime": ["weekday_evening", "weekend"],
    "learningStyle": "读写型"
  }
}

Response: { sessionId, message, stage: "open", options: [...], diagnosisSoFar: null }
```

**会话复用**：后端先检查同一用户 10 分钟内对同学科是否存在未完成会话（`stage != 'done'`）。若存在 → 复用该会话返回已有 `sessionId` + 最后一条 AI 消息（学生可从中断处继续）；若不存在 → 创建新会话。

### 5.2 POST /api/planner/diagnosis/continue

```
Request:
{
  "sessionId": "uuid",
  "answer": "三角函数化简老卡住"
}

Response: { sessionId, message, stage, options: [...], diagnosisSoFar: {...} }
```

`answer` 为必填字符串。前端处理：
- 用户点击快捷选项 → 前端将选项文本填入 `answer`（如 "B. 三角恒等变换"）
- 用户手动输入 → `answer` 为输入内容
- 用户跳过 → `answer: "跳过"`
后端不再接收 `selectedOption`，简化处理逻辑。

### 5.3 POST /api/planner/diagnosis/summarize

```
Request:  { "sessionId": "uuid" }

Response:
{
  "sessionId": "uuid",
  "diagnosis": {
    "surface": "三角恒等变换解题无思路",
    "rootCause": "缺乏解题策略",
    "keyObstacle": "畏难情绪",
    "weakPoints": ["诱导公式", "和差化积"],
    "strengths": ["基础代数"],
    "planGoals": ["建立解题框架", "拆解10道母题", "每日微习惯"],
    "estimatedWeeks": 3,
    "suggestedTitle": "3周突破三角函数",
    "confidence": 0.85
  }
}
```

`confidence` 为 0-1 浮点数，反映 AI 对诊断结果的确定性。前端以视觉方式呈现（如进度环 + "AI 对诊断结果有 85% 的信心"）。

### 5.4 POST /api/planner/generate-plan

```
Request:  { "sessionId": "uuid" }

Response:
{
  "plan": {
    "id": "uuid",
    "title": "...",
    "subject": "数学",
    "grade": "高二",
    "status": "active",
    "knowledgeRoute": { "nodes": [...], "edges": [...] },
    "weeklyPlan": [{ "week": 1, "theme": "...", "tasks": [...] }],
    "resources": [{ "contentId": 123, "title": "...", "contentType": "knowledge", "reason": "..." }]
  }
}
```

**事务控制**：整个流程（查询知识图谱 → LLM 生成 → INSERT learning_plans → UPDATE diagnosis_sessions.plan_id）包裹在数据库事务中，任一环节失败自动回滚。

### 5.5 POST /api/planner/plans/:id/adjust

```
Request:
{
  "feedback": "我觉得周计划的时间安排太紧了，每天2小时不太现实",
  "preserveProgress": true   // 默认 true，保留已完成的节点进度
}

Response: { plan: { ... } }  // 与 generate-plan 结构一致
```

后端将原始诊断报告 + 当前 plan_content 快照 + 用户反馈注入 LLM，重新生成 plan_content。若 `preserveProgress=true`，新计划中仍存在的节点保留其完成状态；若节点在新计划中不再出现，其进度记录保留在 `progress_history` 中。

### 5.6 PATCH /api/planner/plans/:id/progress

```
Request:
{
  "completedNodes": ["n1", "n2"],   // 全量替换：前端维护完整列表
  "currentNode": "n3",
  "stuckNodes": ["n4"]              // 可选：标记卡住的节点
}

Response: { plan: { ... } }  // 返回更新后的完整计划
```

采用**全量替换**语义——前端每次发送完整的 `completedNodes` 列表。后端在 `progress` JSONB 列中存储，与 `plan_content`（不变部分）分离。

### 5.7 DELETE /api/planner/plans/:id

```
Response: { ok: true }
```

软删除：`status` → `'archived'`。计划及其关联的诊断会话保留，但不在默认列表中展示。用户可在"已归档"筛选中查看。

### 5.8 POST /api/planner/plans/:id/stuck

```
Request:
{
  "nodeId": "n4",
  "description": "和差化积公式还是搞不清楚什么时候用"
}

Response:
{
  "suggestion": {
    "message": "看来和差化积这一步需要再细化一下...",
    "adjustments": [...]   // 对当前节点的微调建议，不重新生成整个计划
  }
}
```

轻量诊断：仅针对单个卡点节点进行一次追问，复用诊断引擎但不走完整四层流程。结果作为节点微调建议返回，不修改计划结构。

### 5.9 输入验证（Zod Schema）

```typescript
// server/src/validators/planner.ts
import { z } from 'zod';

export const profileSchema = z.object({
  grade: z.enum(['初一','初二','初三','高一','高二','高三']),
  subject: z.string().min(1).max(50),
  currentScore: z.object({
    score: z.number().min(0).max(150),
    fullMark: z.number().min(100).max(150),
  }),
  targetScore: z.number().min(0).max(150),
  textbookVersion: z.string().max(100).default('不指定'),
  availableTime: z.array(z.enum(['weekday_morning','weekday_evening','weekend'])).optional(),
  learningStyle: z.enum(['视觉型','听觉型','读写型','动觉型']).optional(),
});

export const answerSchema = z.object({
  sessionId: z.string().uuid(),
  answer: z.string().min(1).max(500),
});

export const feedbackSchema = z.object({
  feedback: z.string().min(1).max(1000),
  preserveProgress: z.boolean().default(true),
});

export const progressSchema = z.object({
  completedNodes: z.array(z.string()),
  currentNode: z.string().optional(),
  stuckNodes: z.array(z.string()).optional(),
});

// 所有端点在后端用 Zod schema 校验，校验失败返回 400 + 具体错误信息
```

前后端共用类型，前端 ProfileForm 也可用相同的 Zod schema 做客户端校验。

---

## 6. 前端组件设计

### 6.0 LearningPlannerPage（入口页面）

首次进入 `/learning-planner` 时：
- 若有已有计划 → 显示计划列表（PlanCard × N）+ 顶部「新建学习计划」按钮
- 若没有计划 → 显示空状态 + 「创建我的第一个学习计划」CTA 按钮
- 点击「新建」→ 进入 PlannerWizard（Step 1）

从列表点击某个计划 → 直接进入 PlanView（Step 4），可继续跟踪进度。

### 6.1 PlannerWizard（向导容器）

- 管理 4 个步骤的状态切换
- 进度条指示器（Step 1/2/3/4）
- 使用 Zustand `plannerStore` 管理全局状态

### 6.2 ProfileForm（Step 1）

**必填字段**：
- 学段+年级（二级联动下拉）
- 学科（单选按钮组，含"+添加其他"入口）
- 当前分数 / 满分 / 目标分数（三输入）
- 教材版本（下拉选择，含"不确定"和"不指定"——选"不确定"时 AI 可在诊断对话中通过"目前学到哪个章节"间接推断）

**可选字段**（默认折叠）：
- 可用学习时间（图形化时间选择器）
- 学习风格（视觉型/听觉型/读写型/动觉型）

**交互**：提交按钮文案 "让 AI 为你诊断 →"

### 6.3 DiagnosisChat（Step 2）

- 聊天气泡列表（AI 左 + 用户右，消息历史从 session.messages 恢复）
- AI 气泡下方渲染快捷选项按钮（点击即填入 `answer` 并自动发送）
- 底部输入框 + 发送按钮
- 「跳过」链接（发送 `answer: "跳过"`，提示"跳过，让AI换个方式问"）
- 「重新开始诊断」按钮（顶部角落，二次确认后 DELETE 旧会话 → 回到 Step 1）
- 加载状态（AI 思考中... 闪烁指示）
- 网络断开后可通过 sessionId 恢复（页面加载时检查 localStorage 中未完成的 sessionId）

### 6.4 DiagnosisSummary（Step 3）

- 三种颜色分层卡片（🔴表面 🟡深层 🔵障碍）
- AI 置信度展示：进度环 + "AI 对诊断结果有 85% 的信心"
- 计划目标列表 + 预计周期
- 双按钮：「确认，生成学习计划」+「调整诊断」
- 「调整诊断」→ 回到 Step 2，**保留已有消息历史**，允许在此基础上继续对话追加信息

### 6.5 PlanView（Step 4）

- 计划头部：标题 + 元信息 + 分数标签
- 三个 Tab：知识路线图 / 周计划 / 推荐资源
- 「调整计划」按钮 → 弹出输入框（含 `preserveProgress` 勾选框，默认勾选），调用 `/adjust` 端点
- 调整计划时若勾选保留进度 → 新计划中仍存在的节点保留 ✓ 状态
- 调整计划时若清空进度 → 提示"调整计划将重置进度，是否继续？"

### 6.6 移动端适配

- **知识路线图**：移动端（<768px）改为垂直列表 + 折叠展开，每个节点独占一行，依赖关系用缩进表示
- **周计划**：移动端改为纵向卡片堆叠，每天一张卡片
- **向导进度条**：移动端缩小为 4 个圆点 + 当前步骤标签
- **聊天气泡**：选项按钮移动端全宽排列

### 6.7 进度跟踪

- KnowledgeRouteTab 中每个节点可点击切换完成/未完成状态
- 前置依赖未完成的节点显示 🔒 锁定态
- 锁定节点**可预览**（点击查看内容描述），但不可标记完成
- 「强制解锁」功能（长按或右键锁定节点 → 确认提醒 → 解锁），允许非线性学习
- 当前节点显示 ▶ 指示，已完成显示 ✓
- 新增 🆘 状态：「标记卡点」—— 节点右下角小旗子图标，点击触发 stuck 端点
- 进度数据存在 `progress` JSONB 列中（与 `plan_content` 分离）
- PATCH `/api/planner/plans/:id/progress` 采用全量替换语义更新进度

### 6.8 KnowledgeRouteTab

- 复用现有 LearningPathGraph 的拓扑排序逻辑
- 节点：concept / skill / resource，带进度状态（✓/▶/🔒/🆘）
- 每个节点右侧有「标记卡点」小旗子按钮
- 关联内容链接（指向 zhizhiwu/xxx）
- `path_node_id` 字段预留（当前 null），未来可关联 learning_paths 节点

### 6.9 WeeklyPlanTab

- 按周分组卡片
- 每周含：主题 + 每日任务列表（星期 + 时长 + 活动描述 + 关联节点）

### 6.10 ResourcesTab

- 资源卡片列表（最多 5 个）
- 每张卡片：标题 + 内容类型标签 + 推荐理由 + 跳转链接

---

## 7. 数据流

```
ProfileForm → profile JSON
  → POST /diagnosis/start → session + AI 第一问
    → DiagnosisChat 渲染 AI 消息 + 选项
      → 用户选择/输入 answer
        → POST /diagnosis/continue → AI 下一问（循环）
          → stage === 'done' 或超 8 轮
            → POST /diagnosis/summarize → 诊断摘要
              → DiagnosisSummary 展示
                → 用户确认
                  → POST /generate-plan
                    → 后端查询 knowledge_edges + 相关内容
                    → LLM 生成完整 plan_content
                    → INSERT INTO learning_plans
                    → 返回完整 plan JSON
                      → PlanView 渲染
```

---

## 8. 状态管理（plannerStore）

Store 拆分为三个域，避免单一"上帝 Store"：

```typescript
// src/store/plannerStore.ts

// ============ Wizard 域 ============
interface WizardState {
  step: 1 | 2 | 3 | 4
  setStep: (step: 1 | 2 | 3 | 4) => void
  reset: () => void
}

// ============ Diagnosis 域 ============
interface DiagnosisState {
  profile: PlannerProfile | null
  sessionId: string | null
  messages: DiagnosisMessage[]
  diagnosisStage: string
  diagnosisReport: DiagnosisReport | null
  diagnosisLoading: boolean
  // Actions
  submitProfile: (profile: PlannerProfile) => Promise<void>
  sendAnswer: (answer: string) => Promise<void>
  skipQuestion: () => Promise<void>
  requestSummary: () => Promise<void>
  resumeDiagnosis: (sessionId: string) => Promise<void>  // 恢复未完成会话
  resetDiagnosis: () => void
}

// ============ Plan 域 ============
interface PlanState {
  currentPlan: LearningPlan | null
  plans: LearningPlan[]
  planGenerating: boolean
  // Actions
  fetchPlans: (filters?: { status?: string; subject?: string; page?: number }) => Promise<void>
  generatePlan: () => Promise<void>
  adjustPlan: (feedback: string, preserveProgress?: boolean) => Promise<void>
  updateProgress: (completedNodes: string[], currentNode?: string, stuckNodes?: string[]) => Promise<void>
  markStuck: (nodeId: string, description: string) => Promise<void>
  deletePlan: (planId: string) => Promise<void>
}

// ============ Error 域 ============
interface ErrorState {
  error: { type: 'diagnosis' | 'plan' | 'general'; message: string } | null
  clearError: () => void
}
```

类型化 error（`{ type, message }`）使不同步骤能显示不同样式的错误提示。

---

## 9. 错误处理

| 场景 | 处理 |
|------|------|
| LLM 返回非 JSON | 后端解析：去空白→去```json包裹→JSON.parse。失败则重试（最多3次，指数退避 1s→2s→4s），记录原始返回到日志 |
| LLM 3次重试均失败（诊断） | 降级为通用追问："能再具体说说你的困难吗？" |
| LLM 3次重试均失败（计划生成） | 降级为基于规则的通用计划模板（按年级+科目预设的静态模板） |
| 知识图谱查询为空 | 仍然生成计划，不带内容关联 |
| 学生 8 轮未到 done | 强制 summarize，生成有信息量的摘要 |
| 网络错误 | 显示 ErrorRetry + 已保存的 sessionId（可从 localStorage 恢复） |
| 未登录 | 重定向到 /login |
| Rate Limit 超限 | 返回 429 + 提示"今日诊断次数已用完，请明天再来" |
| 事务失败 | 数据库回滚，返回 500 + "计划生成失败，请重试" |

---

## 10. 测试策略

### 10.1 后端单元测试

- `plannerService.test.ts`：Mock LLM，验证四层追问状态转换
- Prompt 解析：验证 JSON 清理逻辑（去空白、去```json、容错）
- Zod 验证：验证各 schema 的正常/边界/非法输入

### 10.2 后端集成测试

- 完整诊断流程：start → continue × N → summarize
- 会话复用：同用户同学科 10 分钟内返回已有 sessionId
- 计划生成：验证 knowledgeRoute / weeklyPlan / resources 三部分存在
- 事务回滚：模拟 LLM 失败，验证数据库无残留数据
- 轮次上限：模拟 8+ 轮自动总结
- 进度更新：全量替换 + 卡点标记
- 调整计划 + 保留进度：新计划中同 ID 节点保持完成状态
- 软删除：DELETE → status='archived' → 不在默认列表

### 10.3 E2E 测试（Playwright）

- 完整向导流程：ProfileForm → DiagnosisChat → DiagnosisSummary → PlanView
- 诊断中断恢复：关闭页面 → 重新打开 → 回到 Step 2
- 计划调整：输入反馈 → 新计划替换 → 进度保留
- 进度更新：点击节点 → 状态切换 → 锁定节点预览
- 卡点标记：标记节点 → 查看微调建议
- 移动端：窄视口下各步骤布局正常

---

## 11. 未来迭代（P2）

以下项目不在本次实现范围，但在规格中预留了扩展点：

| 项目 | 预留方式 |
|------|----------|
| 审计日志（plan_audit_logs 表） | `diagnosis_sessions` 和 `learning_plans` 已有完整时间戳 |
| 多语言 Prompt 支持 | 4.1 节 Prompt 可模板化为 `prompts[lang]` |
| 数据保留策略 | `status='archived'` 可扩展为定时任务自动归档 |
| WebSocket 实时同步 | 计划进度更新可推送至其他设备 |
| 知识图谱缓存 | `queryKnowledgeGraph()` 方法接口已预留，内部可加缓存 |
| 打通 learning_paths | `plan_content.nodes[].path_node_id` 字段已预留 |
| 性能/负载测试 | 架构已预留 Rate Limiting，可在此之上加 k6 测试 |

---

## 12. 不变更范围

- 现有 `learning_paths` 表及相关路由（保持不变）
- 现有 `LearningDashboardPage`（保持不变）
- 现有 AI Chat（`/api/ai/chat`）不变，但诊断对话使用独立的 planner 路由
