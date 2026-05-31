# Feature: 内容治理数据库
Date: 2026-05-28

## 1. Overview

**Goal**: 为汇知网搭建支持双通道入库（直接入库 + 审核入库）、自动审核、举报撤回、申诉、批量操作的内容数据库。

**Success Metrics**:
- 用户提交内容 100% 进入审核流程
- 自动审核处理率 > 70%（明确命中或明确通过，减少人工）
- 所有状态变更可追溯（review_logs）

**In Scope**:
- 统一内容表 + 6 状态流转
- 自动审核引擎（关键词 + 禁止项匹配）
- 举报 → 自动审核 → 撤回 / 人工处理
- 用户申诉机制
- 管理员批量审核操作
- 完整审核审计日志

**Out of Scope**:
- 机器学习自动审核
- 用户信用评分体系
- 压力测试

## 2. Architecture

```
┌─────────────────────────────────────────────────────────┐
│                      前端 (React)                        │
│   UploadPage / AdminPanel / ReportButton / AppealForm   │
└──────────┬──────────────────────────────────┬───────────┘
           │                                  │
    普通用户 API                         管理员 API
           │                                  │
┌──────────▼──────────────────────────────────▼───────────┐
│                    REST API 层                           │
│  POST /api/contents          (提交 → pending)            │
│  POST /api/contents/batch    (管理员批量操作)             │
│  POST /api/reports            (举报 → flagged)           │
│  POST /api/appeals            (申诉 → appealing)         │
│  GET  /api/admin/review-queue (审核队列)                 │
│  POST /api/admin/review/:id   (审核通过/驳回)            │
└──────────┬──────────────────────────────────────────────┘
           │
┌──────────▼──────────────────────────────────────────────┐
│                    服务层                                │
│  ┌─────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │ AutoReview  │  │ ReviewSvc    │  │ ReportSvc     │  │
│  │ 关键词匹配   │  │ 人工审核流转  │  │ 举报处理       │  │
│  │ 禁止项匹配   │  │ 批量操作     │  │ 申诉处理       │  │
│  └─────────────┘  └──────────────┘  └───────────────┘  │
└──────────┬──────────────────────────────────────────────┘
           │
┌──────────▼──────────────────────────────────────────────┐
│                PostgreSQL 数据库                         │
│  contents / keywords / forbidden_items / reports        │
│  / appeals / review_logs / users                        │
└─────────────────────────────────────────────────────────┘
```

### Status Flow

```
管理员/爬虫 ──────→ published ←──────────────────────┐
                     │  ↑    ↓                        │
用户提交 → pending → │  │  withdrawn ←── 自动撤回     │
          自动审核 ──┤  │    ↑          (禁止项命中)   │
          ↓ 不确定    │  │    │                        │
         人工审核 ────┘  │  appealing ← 用户申诉       │
          ↓ 驳回          │    ↑                        │
         rejected ────────┘    │                        │
                               │                        │
用户举报 → flagged → 自动审核 ─┘                        │
           (关键词+禁止项)                              │
             不确定 → 人工审核 → 撤回 / 恢复 published   │
```

6 statuses: `pending` | `published` | `flagged` | `withdrawn` | `rejected` | `appealing`

### Auto-Review Engine

- **Keywords table**: severity = `forbid` (hit → auto-reject), `suspect` (hit → escalate to manual), `safe` (whitelist)
- **Forbidden items table**: `regex` / `phrase` / `condition` matching
- **Decision matrix**:
  - Any forbid keyword or forbidden item match → auto-reject / auto-withdraw
  - Any suspect keyword match → escalate to manual review
  - No hits at all → auto-approve

## 3. Data Model

### contents (统一内容表)

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | gen_random_uuid() |
| content_type | VARCHAR(20) | knowledge/community/collaboration/news |
| title | VARCHAR(200) | NOT NULL |
| summary | TEXT | |
| body | TEXT | |
| extra | JSONB | Module-specific fields |
| tags | TEXT[] | |
| author_id | UUID FK → users | |
| source | VARCHAR(10) | user/admin/crawler |
| status | VARCHAR(15) | Default 'pending' |
| likes_count | INTEGER | Default 0 |
| comments_count | INTEGER | Default 0 |
| bookmarks_count | INTEGER | Default 0 |
| views_count | INTEGER | Default 0 |
| hotness | FLOAT | Default 0 |
| featured | BOOLEAN | Default FALSE |
| created_at | TIMESTAMPTZ | Default now() |
| updated_at | TIMESTAMPTZ | Default now() |
| published_at | TIMESTAMPTZ | |
| withdrawn_at | TIMESTAMPTZ | |

### keywords (关键词库)

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| word | VARCHAR(100) UNIQUE | |
| severity | VARCHAR(10) | forbid/suspect/safe |
| category | VARCHAR(30) | 涉政/色情/暴力/广告 |
| created_by | UUID FK → users | |
| created_at | TIMESTAMPTZ | |

### forbidden_items (禁止项)

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| name | VARCHAR(200) | |
| description | TEXT | |
| match_type | VARCHAR(20) | regex/phrase/condition |
| match_value | TEXT | Pattern or condition JSON |
| created_by | UUID FK → users | |
| is_active | BOOLEAN | Default TRUE |
| created_at | TIMESTAMPTZ | |

### reports (举报记录)

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| content_id | UUID FK → contents | ON DELETE CASCADE |
| reporter_id | UUID FK → users | |
| reason | VARCHAR(100) | |
| detail | TEXT | |
| status | VARCHAR(15) | pending/auto_confirmed/auto_cleared/manual_confirmed/manual_cleared |
| reviewed_by | UUID FK → users | |
| reviewed_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

UNIQUE(content_id, reporter_id)

### appeals (申诉记录)

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| content_id | UUID FK → contents | ON DELETE CASCADE |
| user_id | UUID FK → users | |
| reason | TEXT | |
| status | VARCHAR(15) | pending/approved/rejected |
| reviewed_by | UUID FK → users | |
| reviewed_at | TIMESTAMPTZ | |
| created_at | TIMESTAMPTZ | |

### review_logs (审核日志)

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| content_id | UUID FK → contents | ON DELETE CASCADE |
| action | VARCHAR(20) | auto_approve/auto_reject/manual_approve/manual_reject/withdraw/flag/appeal/restore |
| from_status | VARCHAR(15) | |
| to_status | VARCHAR(15) | |
| operator_id | UUID FK → users | NULL = auto |
| operator_type | VARCHAR(10) | auto/manual |
| reason | TEXT | |
| created_at | TIMESTAMPTZ | |

## 4. Error Handling

| Scenario | Response |
|----------|----------|
| PostgreSQL 连接断开 | 500, connection pool retry 3x, no degradation |
| 关键词/禁止项表为空 | Skip auto-review, route to manual queue directly |
| 自动审核异常/超时 | Degrade to manual, never block submission |
| 举报目标非 published 状态 | 400, refuse to create report |
| 申诉目标非 rejected/withdrawn | 400, refuse to create appeal |
| 并发审核冲突 | Optimistic lock: WHERE status=old_status, return conflict on 0 rows updated |
| 批量操作部分失败 | Transaction rollback, return error list |
| 重复举报同一内容 | UNIQUE constraint, return "已举报" |
| 内容为空/过长 | API layer validation, 400 |

## 5. Testing Strategy

| Type | Focus | Tests |
|------|-------|-------|
| Unit | AutoReviewService | Forbid hit → reject, suspect hit → escalate, clean → approve, empty/whitespace edge cases |
| Unit | StatusMachine | Valid transitions pass, invalid transitions throw (published→pending, rejected→flagged) |
| Integration | API endpoints | Submit → auto-review → verify result; Report → auto-review → withdraw chain; Admin queue pagination/filtering; Batch operation rollback |
| Integration | Concurrency | Two admins reviewing same content → optimistic lock returns conflict |
| E2E | User flows | Submit → "pending" UI → admin approve → visible in list; Report → admin sees flagged → process; Appeal → admin restore/reject |
| E2E | Auth boundaries | Non-admin hits /api/admin/* → 403; unauthenticated submit → 401 |

## 6. Open Questions

1. Seed keyword list needed at launch — prepare common Chinese sensitive words
2. `review_logs` table growth — consider monthly partitioning post-MVP
3. Batch operation size limit — recommend max 100 items per batch
