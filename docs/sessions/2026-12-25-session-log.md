# 会话日志 — 2026-12-25

## 会话目标

汇知网「从全到精、专精化学」大改的第一阶段：打地基。面向初高中与大学化学学习者，学习台按「学 / 练 / 考 / 问」四段组织，本次只做渲染层 + 题库数据层 + 验收 demo 页，**不动**现有四个内容模块（知无涯 / 社区 / 协作 / 资讯）的路由与数据。

---

## Phase 1: 化学渲染层（前端可复用）

| 文件 | 说明 |
|------|------|
| `src/lib/chem.ts` | 渲染内核：KaTeX + mhchem（`\ce{}`）、`$$...$$` / `$...$` 解析、marked 解析 Markdown、DOMPurify 清洗；解析失败降级为原文不抛错 |
| `src/components/chemistry/ChemText.tsx` | 统一化学文本组件，正文 / 题干 / 选项 / 解析 / 评论复用；`inline` 模式不解析 Markdown |
| `src/components/chemistry/SmilesStructure.tsx` | 结构式组件，SMILES 为唯一真源，前端先用 SmilesDrawer 兜底，解析失败显示降级提示 |
| `src/components/chemistry/index.ts` | 统一出口 |
| `src/index.css` | KaTeX 字号、`katex-display` 横向滚动、渲染失败提示样式 |

要点：
- 公式先替换成私有区字符占位 → Markdown 解析 → 清洗 → 再回填 KaTeX HTML，避免 KaTeX 输出被 marked / DOMPurify 破坏。
- KaTeX 输出不做二次清洗（`trust: false` 已阻断 `\href` 之类注入）。

---

## Phase 2: 题库数据结构（`server/sql/039_question_bank.sql`）

题目不进 `contents.extra`：题型 / 知识点 / 年份是高频查询维度，必须能建索引。

| 表 | 关键字段 |
|---|---|
| `knowledge_points` | `code`（`JR9-C3-02` 式）、`stage`（junior/senior/college）、`textbook`、`parent_id`、`title`、`summary`、`difficulty` |
| `questions` | `type` 8 种（single/multi/fill/judge/calc/structure/mechanism/experiment）、`stem`（Markdown + `$chem$`）、`options` / `answer` / `media` 均 JSONB、`analysis`、`difficulty`、`source`、`exam_year`、`generator_id`、`status` 默认 `pending` |
| `question_kps` | 题目 ↔ 知识点，`is_primary` 标记主知识点 |
| `attempts` / `attempt_answers` | 练习 / 测验会话与单题作答 |
| `wrong_book` | 错题本（`UNIQUE(user_id, question_id)`） |
| `kp_mastery` | 知识点掌握度（0–1 + 对错计数） |

索引：`status` / `type` / `difficulty` / `exam_year` / `source` / `generator_id`、`(status, type, difficulty)` 组合、`question_kps(knowledge_point_id)`、`wrong_book(user_id, mastered)`。

---

## Phase 3: 种子数据（`server/sql/040_question_bank_seed.sql`）

- 知识点 39 个：初中 13 / 高中 17 / 大学 9，两级层次（章节点挂叶子节点）。
- 30 道题：基础概念 10、无机 10、有机 10；覆盖全部 8 种题型，难度 1–4，跨初高中到大学；每题带解析，stem / analysis 均为 Markdown + `$...$` 混排。
- 题目用固定 UUID + `ON CONFLICT (id) DO NOTHING`，知识点用 `code` 冲突忽略，`question_kps` 用 `(question_id, knowledge_point_id)` 冲突忽略 —— 整个文件可重复执行。
- 种子题 `status` 显式写为 `published`（人工审核过的示范内容），表默认值仍是 `pending`。

---

## Phase 4: 后端接口 + 验收页

- `server/src/routes/questions.ts`：`GET /api/questions`（stage / type / kp / difficulty / limit / offset，带知识点聚合）、`GET /api/questions/kps`、`GET /api/questions/:id`，只返回 `published`；`server/src/app.ts` 挂载 `/api/questions`。
- `src/pages/ChemDemoPage.tsx` + `src/App.tsx`：`/dev/chem-demo`，三段验收 —— ① 化学式 / 沉淀↓ / 气体↑ / 可逆⇌ / 条件标注 / 离子式 / 有机式 / Markdown 混排；② 8 个结构式 + 非法 SMILES 降级；③ 30 道种子题（学段筛选、题型标签、知识点码、答案与解析展开）。
- 新增依赖：`katex`、`smiles-drawer`、`marked`、`@types/katex`。

---

## 验证结果

- **迁移**：`039` + `040` 在 Neon 云库与本地 PostgreSQL 17 均执行成功；重复执行安全。
- **数据**：Neon 上 `questions` 30 行（single 11 / calc 4 / fill 3 / experiment 3 / multi 3 / judge 2 / structure 2 / mechanism 2），`knowledge_points` 39 行，30 题全部有主知识点。
- **接口**：`/api/questions` 返回 `total=30`；`?stage=college` 6 条；`?type=structure` 2 条；`/api/questions/kps?stage=junior` 13 条。
- **页面**：Playwright 打开 `/dev/chem-demo`，`katex-error = 0`、`article = 30`、结构式 svg 折线 86 条、无 page error；截图肉眼确认化学式上下标、沉淀↓、气体↑、可逆⇌、条件标注、分子骨架均正常。

### 踩到并修掉的问题

1. **种子 SQL 里反斜杠多转义一层**：普通文本字段误按 JSON 写了 `\\ce`，入库后是双反斜杠，KaTeX 把 `\\` 当换行、`^` 报 "Expected group after '^'"（4 处报错、16 处静默显示成 `ce{...}` 文本）。修法：普通文本列用单反斜杠，只有 JSONB 字面量保留 JSON 转义。
2. **长方程式横向溢出卡片**：`ChemText` 行内模式下 KaTeX 不换行，给卡片加 `min-w-0` + 容器 `overflow-x-auto`。
3. **Neon 连接超时**：Node 24 默认走 IPv6，需要 `NODE_OPTIONS=--dns-result-order=ipv4first` 才能连上。

---

## 已知问题（历史遗留，非本次引入）

- `npm run build`（`tsc -b`）与 `npm run lint` 在仓库里本就有大量报错：`CelestialSphere.tsx` 缺 `setHasError`、`AIAnswerCard` 引用不存在的类型、多处未使用变量等；后端 `services/column/scheduler.ts` 有 `Cannot find namespace 'cron'`。本次新增文件无类型错误。
- `SmilesStructure` 的 `setState`-in-effect 触发 `react-hooks/set-state-in-effect` 告警，与既有页面（`FiguresPage`）同款写法，未阻塞。
- `npm run db:migrate` 会按文件名顺序执行全部 SQL，若某条历史迁移非幂等中断，需单独执行 `039` / `040`。

---

## 下一步

1. `/drill` 练习页：按学段 / 知识点 / 题型抽题，作答落 `attempts` + `attempt_answers`，错题进 `wrong_book`，并更新 `kp_mastery`。
2. 3 个参数化出题器（同一题干模板 + 随机参数 + 自动生成答案解析），`generator_id` 已预留字段：
   - 化学方程式配平 / 物质的量计算
   - 溶液浓度与稀释（含误差分析）
   - 有机同分异构体计数
3. 「考」段：组卷 + 计时 + 交卷判分；「问」段：题目上下文问答（复用现有 AI 链路）。

---

## 本会话关键教训

1. **SQL 里的文本字段和 JSONB 字段转义规则不同**：`standard_conforming_strings = on` 时普通文本的 `\\` 就是两个反斜杠，只有 JSON 字符串里才需要转义。写完种子数据要回查入库后的实际字符，而不是看 SQL 源码。
2. **渲染层必须做失败可见**：KaTeX 默认 `throwOnError: false` 会把错误渲染成红色原文，容易被忽略；统计 `.katex-error` 数量是最快的验收手段。
3. **结构和公式是两个独立风险点**：mhchem 的条件标注、气体 / 沉淀符号要逐条肉眼过；SmilesDrawer 的失败路径要专门放一个非法 SMILES 在 demo 页上，否则线上坏了也不知道。
4. **验收页比单测更适合渲染层**：渲染正确性靠截图比对，DOM 计数只能证明「有东西」，不能证明「对」。
