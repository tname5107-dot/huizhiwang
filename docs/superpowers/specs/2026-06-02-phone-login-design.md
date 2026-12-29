# 手机号登录功能设计

**日期:** 2026-06-02
**状态:** 已批准

## 概述

将汇知网从用户名+密码登录改为手机号登录体系。注册用验证码，登录用密码。新用户自动生成随机用户名，后续可修改。

## 一、数据库变更

### users 表改动

```sql
ALTER TABLE users ADD COLUMN phone VARCHAR(20);
ALTER TABLE users ADD COLUMN country_code VARCHAR(4) DEFAULT '+86';
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
```

- `phone` + `country_code` 组合唯一
- `password_hash` 可为 NULL（验证码注册后未设密码）
- `username` 保持 NOT NULL，注册时自动生成随机名

### 约束

```sql
CREATE UNIQUE INDEX idx_users_phone ON users (phone, country_code) WHERE phone IS NOT NULL;
```

## 二、验证码系统

### 存储：内存 Map

```
Map<"phone:country_code", { code: string, expiresAt: number, attempts: number }>
Map<"phone:date", count: number>  // 每日次数限制
```

### 规则

| 参数 | 值 |
|------|-----|
| 验证码长度 | 6 位数字 |
| 有效期 | 5 分钟 |
| 每日上限 | 10 次/手机号 |
| 开发环境 | 验证码在 API 响应中返回 |

### 发送限制

- 同一手机号 60 秒内不可重复发送
- 同一手机号每日最多 10 次

## 三、后端 API

### 新增/改造路由（auth.ts）

**POST `/api/auth/send-code`**
```
Body: { phone: string, countryCode: string }
→ 检查每日次数 ≤ 10
→ 检查 60 秒冷却
→ 生成 6 位随机码，5 分钟过期
→ 开发环境返回: { code: "123456", message: "验证码已发送" }
→ 生产环境返回: { message: "验证码已发送" }
```

**POST `/api/auth/register`**
```
Body: { phone: string, countryCode: string, code: string }
→ 验证码校验（存在、未过期、匹配）
→ 生成随机用户名 "用户XXXX" (1000-9999)
→ INSERT users (phone, country_code, username)
→ 返回: { token, user, needPassword: true }
```

**POST `/api/auth/login`**（改造）
```
Body: { phone: string, countryCode: string, password: string }
→ WHERE phone = $1 AND country_code = $2
→ bcrypt 比对密码
→ 返回: { token, user }
```

### 辅助路由

**POST `/api/auth/set-password`**（首次设密码或修改密码，需 JWT）
```
Body: { password: string }
→ 如果 password_hash IS NULL，直接设置
→ 如果已存在，要求提供 currentPassword
```

**PATCH `/api/settings/profile`**（扩展，支持 username 修改）

**PUT `/api/settings/phone`**（更换手机号）
```
Body: { phone: string, countryCode: string, code: string }
→ 验证码校验 → 更新 phone
```

## 四、前端改造

### 登录页 (LoginPage.tsx)

**Tab 1 - 登录：**
- `CountryCodeSelect` 下拉 + 手机号输入框（合并为 `PhoneInput`）
- 密码输入框
- "忘记密码？"链接
- 登录按钮 → 成功后跳转首页

**Tab 2 - 注册：**
- `CountryCodeSelect` 下拉 + 手机号输入框
- "获取验证码"按钮（60 秒倒计时）
- 6 位验证码输入框（单行，数字 only）
- "注册"按钮 → 成功后弹出设密码弹窗

### 国家码下拉组件 (CountryCodeSelect)

选项列表：
| 区号 | 地区 | 国旗 |
|------|------|------|
| +86 | 中国 | 🇨🇳 |
| +852 | 香港 | 🇭🇰 |
| +886 | 台湾 | 🇹🇼 |
| +1 | 美国 | 🇺🇸 |
| +81 | 日本 | 🇯🇵 |
| +82 | 韩国 | 🇰🇷 |
| +65 | 新加坡 | 🇸🇬 |

默认 +86，点击弹出下拉菜单。

### 首次设密码弹窗

注册成功后 → `needPassword: true` → 弹出 Dialog：
- 标题："设置密码（可选）"
- 新密码 + 确认密码输入框
- "设置密码"按钮 + "跳过"按钮
- 跳过直接进入首页

### 设置页 (SettingsPage.tsx)

**个人资料区域新增：**
- 用户名输入框（可修改，随其他资料一起保存）

**账号安全区域新增：**
- 手机号显示行（脱敏显示 + "更换"按钮）
- 更换手机号弹窗：新手机号 + 验证码
- 未设密码用户显示"设置密码"入口（替换"修改密码"区域）
- 已设密码用户保留"修改密码"区域

## 五、类型定义变更

```typescript
// src/types/index.ts
interface User {
  // ... 现有字段
  phone?: string
  countryCode?: string
  needPassword?: boolean  // 登录后前端检查用
}
```

## 六、authStore 变更

- `login(user)` — user 对象新增 phone、countryCode
- 现有逻辑基本不变（JWT + persist）

## 七、兼容性考虑

- 现有 3 个 admin 账号 phone 为 NULL，保持用户名+密码登录可用
- 后端 login 路由兼容两种登录方式：优先按 phone 查，phone 为空时回退到 username 查询
- 老用户访问设置页可绑定手机号

## 八、安全措施

- 验证码单次使用后标记失效
- 验证码错误 5 次后失效
- 登录失败 5 次锁定 15 分钟（IP 级别，可选）
- 更换手机号需验证当前手机号（如已绑定）
