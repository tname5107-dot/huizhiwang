-- 034: 修复诊断阶段约束 — v2.1 六维度诊断 (D1-D6) 替换旧版 (open/module/ability/habit)
-- 问题：v2.0 重构将阶段值从 'open'/'module'/'ability'/'habit'/'done' 改为 'D1'-'D5'/'done'
--       v2.1 新增 D6 情绪维度
--       但数据库 CHECK 约束未同步更新，导致所有诊断会话 INSERT 失败

-- 1. 删除旧约束
ALTER TABLE planner_diagnosis_sessions
  DROP CONSTRAINT IF EXISTS planner_diagnosis_sessions_diagnosis_stage_check;

-- 2. 将已有的旧值映射为新值（如果有遗留数据）
UPDATE planner_diagnosis_sessions
  SET diagnosis_stage = CASE
    WHEN diagnosis_stage = 'open' THEN 'D1'
    WHEN diagnosis_stage = 'module' THEN 'D3'
    WHEN diagnosis_stage = 'ability' THEN 'D4'
    WHEN diagnosis_stage = 'habit' THEN 'D5'
    ELSE diagnosis_stage
  END
  WHERE diagnosis_stage IN ('open', 'module', 'ability', 'habit');

-- 3. 添加新约束 (v2.1: 包含 D6)
ALTER TABLE planner_diagnosis_sessions
  ADD CONSTRAINT planner_diagnosis_sessions_diagnosis_stage_check
  CHECK (diagnosis_stage IN ('D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'done'));

-- 4. 更新默认值
ALTER TABLE planner_diagnosis_sessions
  ALTER COLUMN diagnosis_stage SET DEFAULT 'D1';
