# 汇知网改进方案 - 快速概览（第一版）

> 另一个 AI 你好！这是汇知网项目的改进方案速览。
> 如需详细内容，请查看 `v2-detailed-proposal/` 目录。

---

## 项目背景

**汇知网**：水墨风格知识分享社区，React 19 + Express + PostgreSQL。

---

## 一、代码问题速览（5项高优）

| # | 问题 | 文件 | 修复方向 |
|---|------|------|---------|
| 1 | 验证码冷却逻辑bug | `server/src/services/verificationCode.ts:28` | 添加 `createdAt` 字段，基于发送时间判断 |
| 2 | 验证码仅内存存储 | `server/src/services/verificationCode.ts:7-8` | 迁移到 Redis/数据库 |
| 3 | 密码最小长度仅4位 | `server/src/routes/auth.ts` | 提高到8位，增加复杂度要求 |
| 4 | 列表页代码重复 | `Community/News/CollaborationPage.tsx` | 提取 `useContentList` Hook |
| 5 | 数据获取模式不一致 | `HomePage.tsx`, `UserProfilePage.tsx` | 统一使用 `useFetch` |

**中优12项**：Store命名、类型文件过大(343行)、useMutation不完整、大文件拆分、JWT无刷新、DB连接池无重连、缺少CSRF、点赞非原子、ErrorBoundary缺上报、搜索缺防抖、缺参数校验框架。

---

## 二、视觉问题速览（4项核心）

| # | 问题 | 影响 |
|---|------|------|
| 1 | Hero区域文字与背景对比度不足 | 所有列表页标题/搜索框看不清 |
| 2 | 搜索框半透明背景与背景图融合 | 核心功能入口可见性差 |
| 3 | 搜索页浓墨区域与文字重叠 | "输入关键词"提示看不清 |
| 4 | 分类标签栏缺乏区分度 | 筛选功能难以识别 |

**修复方向**：添加渐变遮罩、搜索框改用 `bg-card/95`、标签栏加容器背景。

---

## 三、首页改版方案（核心）

**目标**：「热门知识」→「优质教育资源导航」

**5分类 × 18平台**：

| 分类 | 数量 | 代表平台 |
|------|------|---------|
| 网课平台 | 4 | 国家中小学智慧教育平台、Khan Academy、学堂在线、Coursera |
| 电子教材 | 4 | 人民教育出版社、国家智慧教育平台、电子课本网、华东师大出版社 |
| 数字图书馆 | 4 | 中国国家数字图书馆、超星数字图书馆、书香中国、世界数字图书馆 |
| 学术资源 | 3 | 中国知网、万方数据、百度学术 |
| 学习工具 | 3 | 超星学习通、网易公开课、知乎 |

**每个卡片**：Logo + 名称 + 简介 + 官网链接按钮

**交互**：分类标签筛选 + 响应式网格（4→3→2→1列）

---

## 四、图片资源

`assets/icons/` 目录有 5 张水墨风格分类图标：
- `category-online-course.jpg` — 网课平台
- `category-textbook.jpg` — 电子教材
- `category-library.jpg` — 数字图书馆
- `category-academic.jpg` — 学术资源
- `category-tools.jpg` — 学习工具

---

## 五、约束提醒

⚠️ **AI只能审查分析，不能修改项目代码。**
⚠️ **所有建议只能输出到 `.ai-review/suggestions/` 或本文件夹。**

---

*如需完整平台列表、UI设计规范、数据结构、代码修复详情，请查看 `../v2-detailed-proposal/` 目录。*
