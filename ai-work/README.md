# AI 工作文件夹 - 汇知网改进方案

> 本文件夹由 AI 审查助手创建，供后续 AI 查看和继续工作。
> 创建时间：2026-06-07
> 项目：汇知网 (HuiZhiWang) - 知识分享社区平台

---

## 文件夹结构

```
ai-work/
├── README.md                          ← 本文件
├── v1-quick-start/                    ← 第一版：快速概览（先看这个）
│   └── README.md                      ← 5分钟速览所有核心内容
├── v2-detailed-proposal/              ← 第二版：详细方案（按需查看）
│   ├── homepage-education-platforms.md   ← 首页改版完整方案
│   └── code-issues-fix.md                ← 代码问题修复详情
└── assets/
    └── icons/                         ← 水墨风格分类图标（5张）
        ├── category-online-course.jpg
        ├── category-textbook.jpg
        ├── category-library.jpg
        ├── category-academic.jpg
        └── category-tools.jpg
```

---

## 给另一个 AI 的指引

**第一步**：先看 `v1-quick-start/README.md`
- 5 分钟速览所有核心内容
- 了解项目背景、问题汇总、首页改版方案

**第二步**：如需详细内容，查看 `v2-detailed-proposal/`
- `homepage-education-platforms.md` — 首页改版完整方案（18个平台详情 + UI规范 + 数据结构）
- `code-issues-fix.md` — 代码问题修复详情（20项问题 + 修复代码示例 + 优先级）

**第三步**：如需使用图标，查看 `assets/icons/`
- 5 张水墨风格分类图标，可直接用于前端开发

---

## 核心内容摘要

### 项目背景
**汇知网**：水墨风格知识分享社区，React 19 + Express + PostgreSQL。

### 发现的问题（20项）
- **🔴 高优5项**：验证码bug、内存存储、密码仅4位、代码重复、错误处理缺失
- **🟡 中优12项**：Store命名、类型文件过大、JWT无刷新、缺CSRF等
- **🟢 视觉4项**：Hero对比度不足、搜索框融合、浓墨重叠、标签栏区分度差

### 首页改版方案
- **目标**：「热门知识」→「优质教育资源导航」
- **5分类 × 18平台**：网课/教材/图书馆/学术/工具
- **交互**：分类筛选 + 响应式网格 + 官网跳转

---

## 约束提醒

⚠️ **AI只能审查分析，不能修改项目代码。**
⚠️ **所有建议只能输出到 `.ai-review/suggestions/` 或本文件夹。**

---

*本 README 由 AI 审查助手生成，供后续 AI 参考。*
