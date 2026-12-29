# Feature: 用户系统精进 (User System Enhancement)

**Date**: 2026-05-31
**Status**: Approved

## 1. Overview

**Goal**: 补齐用户系统缺失的基础功能，新建干净独立的页面，不动已有工作代码。

**Success Metrics**:
- 用户可以点击任意用户名/头像跳转查看其公开资料
- 用户可以在设置页修改密码、绑定/验证邮箱
- 忘记密码可通过邮箱重置

**In Scope (P0)**:

| 功能 | 路由 | 说明 |
|------|------|------|
| 查看他人资料 | `/users/:id` | 横幅式布局，公开资料+内容tab |
| 设置页面 | `/settings` | 单列垂直式，个人资料+账号安全 |
| 邮箱字段+验证 | — | users 表加 email/email_verified |
| 修改密码 | `/settings` 内 | 需旧密码 |
| 忘记密码 | `/forgot-password`, `/reset-password` | 邮箱验证码流程 |
| 邮件服务 | — | Resend API 接入 |

**Out of Scope (P1-P2)**:
- 关注/粉丝系统
- 屏蔽用户、账号注销
- 2FA、OAuth 社交登录
- 活跃状态展示

## 2. Design Decisions

| 决策 | 选择 | 理由 |
|------|------|------|
| 实施方案 | 混合式 (方案 C) | 新建页面干净写，不动已有工作代码 |
| 社交模型 | 好友 + 关注/粉丝共存 | 本次不实现关注，为后续预留 |
| 邮件服务 | Resend | npm 包简洁，免费额度充足 |
| 他人资料布局 | 横幅式 | 封面+头像+简介，视觉层次丰富 |
| 设置页布局 | 单列垂直式 | 分区排列，滚动即可查看全部 |

## 3. Data Model

### users 表新增字段

```sql
ALTER TABLE users ADD COLUMN email VARCHAR(255) UNIQUE;
ALTER TABLE users ADD COLUMN email_verified BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN email_verify_token VARCHAR(64);
ALTER TABLE users ADD COLUMN password_reset_token VARCHAR(64);
ALTER TABLE users ADD COLUMN password_reset_expires TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN last_active_at TIMESTAMPTZ;
```

### 新增 login_history 表

```sql
CREATE TABLE login_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  ip VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_login_history_user ON login_history(user_id, created_at DESC);
```

## 4. API Routes

### 新增

| 方法 | 路径 | 认证 | 说明 |
|------|------|------|------|
| GET | `/api/users/:id` | optional | 查看他人公开资料 |
| PATCH | `/api/settings/profile` | required | 修改个人资料 |
| PUT | `/api/settings/password` | required | 修改密码（需旧密码） |
| PUT | `/api/settings/email` | required | 绑定/修改邮箱 |
| POST | `/api/settings/email/verify` | required | 发送验证邮件 |
| GET | `/api/settings/email/verify/:token` | none | 确认邮箱（链接点击） |
| POST | `/api/auth/forgot-password` | none | 发送重置密码邮件 |
| POST | `/api/auth/reset-password` | none | 通过 token 重置密码 |
| GET | `/api/settings/login-history` | required | 查看登录历史 |

### 需修改的已有路由

| 路由 | 变更 |
|------|------|
| `POST /api/auth/register` | 可选接收 `email` 字段 |
| `POST /api/auth/login` | 写入 `login_history`，更新 `last_active_at` |
| `GET /api/users` | 改为公开（去掉 authenticate） |
| `GET /api/users/:id` | 当前返回自己资料，改为 `optionalAuth` 查任意用户 |
| `PATCH /api/users/:id` | 不变（保持可通过此接口编辑自己） |

## 5. Frontend Changes

### 新建页面

| 页面 | 路由 | 布局 |
|------|------|------|
| `UserProfilePage` | `/users/:id` | 横幅式：封面+头像+简介+技能+统计+tabs |
| `SettingsPage` | `/settings` | 单列垂直式：个人资料区+账号安全区 |
| `ForgotPasswordPage` | `/forgot-password` | 居中卡片：输入邮箱→发送重置链接 |
| `ResetPasswordPage` | `/reset-password?token=xxx` | 居中卡片：输入新密码 |

### 需修改的已有文件

| 文件 | 变更 |
|------|------|
| `LoginPage.tsx` | 添加"忘记密码？"链接；注册表单加可选邮箱字段 |
| `App.tsx` (路由) | 添加 4 条新路由 |
| `ProfilePage.tsx` | "编辑资料"按钮改为跳转 `/settings` |
| `src/types/index.ts` | 添加 EmailSettings, LoginHistoryEntry 类型 |

### 新建组件

| 组件 | 用途 |
|------|------|
| `ProfileBanner` | 横幅式头部，复用于 UserProfilePage |
| `SettingsSection` | 设置页分区容器 |

### 不动

`EditProfileDialog.tsx`, `authStore.ts`, `main.tsx`, `ChatPage.tsx`, 等。

## 6. Error Handling

| 场景 | 响应 |
|------|------|
| 邮箱已被其他用户绑定 | 409 "该邮箱已被使用" |
| 邮箱验证 token 无效/过期 | 400 "验证链接无效或已过期" |
| 修改密码时旧密码错误 | 403 "当前密码错误" |
| 密码重置 token 过期 | 400 "重置链接已过期，请重新申请" |
| 频繁发送邮件 | 429 "发送太频繁，请稍后再试"（60s 间隔） |
| 查看不存在的用户 | 404 "用户不存在" |

## 7. Testing Strategy

| 类型 | 覆盖 | 工具 |
|------|------|------|
| 后端单元/集成 | auth 路由（注册+邮箱、登录+历史、忘记/重置密码）、settings 路由、users 路由 | Vitest |
| 前端 E2E | 查看他人资料、设置页修改密码、忘记密码全流程 | Playwright |

## 8. 使用的 Skills 与 MCP

### Skills
- `superpowers:brainstorming` — 需求探索与方案设计（当前阶段）
- `superpowers:writing-plans` — 生成详细实施计划（下一步）
- `superpowers:using-git-worktrees` — 创建隔离工作区

### MCP 工具
- `playwright` — 浏览器自动化测试（E2E），验证全流程
- `github` — PR 创建、代码审查、issue 管理

## 9. 部署注意事项

- 新增 `RESEND_API_KEY` 环境变量
- 新增 `EMAIL_FROM` 环境变量（发件人地址）
- 数据库迁移：`server/sql/015_user_system.sql`
- 无需 HTTPS 即可使用（邮件服务通过 API 发送，不依赖本地 cookie secure）

## 10. Open Questions

- [ ] Resend API 是否需要国内网络可达？（可能需要代理）
- [ ] 邮箱验证过期时间设为多久？（默认 24h）
