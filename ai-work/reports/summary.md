# 审查总结

## 项目概览

**汇知网 (HuiZhiWang)** 是一个知识分享社区平台，采用现代技术栈：
- **前端**: Vite 8 + React 19 + TypeScript 6 + Tailwind CSS 4 + shadcn/ui + Zustand + React Router 7
- **后端**: Express 4 + TypeScript + PostgreSQL (Neon 云数据库)
- **特色**: 水墨风格 UI 设计，统一内容表架构，自动审核引擎

## 发现的问题汇总

### 🔴 高优先级（5 项）

| # | 问题 | 位置 | 影响 |
|---|------|------|------|
| 1 | **验证码冷却时间计算逻辑有误** | `server/src/services/verificationCode.ts:28` | 可能导致短信轰炸或用户体验问题 |
| 2 | **验证码仅内存存储** | `server/src/services/verificationCode.ts:7-8` | 服务重启失效，无法水平扩展 |
| 3 | **密码最小长度仅 4 位** | `server/src/routes/auth.ts` | 极易被暴力破解 |
| 4 | **列表页代码高度重复** | `CommunityPage.tsx`, `NewsPage.tsx`, `CollaborationPage.tsx` | 维护困难，容易引入不一致 bug |
| 5 | **数据获取模式不一致，部分缺少错误处理** | `HomePage.tsx`, `UserProfilePage.tsx` | 页面失败时用户体验差 |

### 🟡 中优先级（12 项）

| # | 问题 | 位置 |
|---|------|------|
| 1 | Store 文件命名与内容不匹配 | `src/store/knowledgeStore.ts` |
| 2 | 类型定义文件过于庞大（343 行） | `src/types/index.ts` |
| 3 | useMutation Hook 功能不完整 | `src/hooks/useMutation.ts` |
| 4 | 大文件需要拆分 | `ReviewQueuePage.tsx` (518行), `SettingsPage.tsx` (533行) |
| 5 | JWT 无 Refresh Token 机制 | `server/src/middleware/auth.ts` |
| 6 | 数据库连接池缺少重连机制 | `server/src/db/pool.ts` |
| 7 | 缺少 CSRF 保护 | `server/src/app.ts` |
| 8 | 点赞操作非原子性 | `server/src/routes/knowledge.ts` |
| 9 | 全局 fetch override 401 处理不完整 | `src/main.tsx:38-41` |
| 10 | ErrorBoundary 缺少错误上报 | `src/components/layout/ErrorBoundary.tsx` |
| 11 | 搜索功能缺少防抖 | `src/components/layout/Header.tsx` |
| 12 | 缺少请求参数校验框架 | `server/src/routes/` 多个文件 |

### 🟢 低优先级（8 项）

- 导出风格不一致（命名导出 vs 默认导出）
- 文件上传路径遍历风险
- 分页参数防御性编程不足
- 数据库 SSL 配置过于宽松
- 硬编码中文文案（国际化准备）
- 加载状态处理不一致
- 暗色模式切换可能不完整
- 缺少 API 版本控制

## 优点

1. **项目结构清晰** — 按功能分层，组件复用意识好
2. **水墨风主题有特色** — 设计系统完整，动画效果丰富
3. **安全基础扎实** — 参数化查询、密码哈希、JWT、Helmet、限流
4. **已知问题已记录** — CLAUDE.md 中详细记录了常见坑点和修复方案
5. **技术栈现代化** — React 19、Tailwind CSS 4、Vite 8 等最新版本

## 建议修复顺序

### 第一阶段（安全相关）
1. 修复验证码冷却逻辑 bug
2. 将密码最小长度提高到 8 位
3. 验证码存储迁移到 Redis/数据库

### 第二阶段（代码质量）
4. 拆分 `knowledgeStore.ts` 和 `types/index.ts`
5. 提取列表页通用逻辑
6. 统一数据获取模式

### 第三阶段（架构优化）
7. 引入 Zod 参数校验
8. 提取共享 SQL 片段
9. 实现 JWT Refresh Token 机制

### 第四阶段（体验优化）
10. 完善 ErrorBoundary
11. 添加搜索防抖
12. 统一加载状态
