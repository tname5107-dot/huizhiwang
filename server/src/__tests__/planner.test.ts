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
    expect(plan.weeklyPlans.length).toBeGreaterThan(0);
    expect(plan.principles.length).toBeGreaterThan(0);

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
    const taskKey = 'w1-t1'; // First task of week 1

    await updateProgress(plan.id, testUserId, {
      completedTasks: [taskKey],
      currentNode: 'w1-t2',
      stuckNodes: [],
    });

    const { plan: adjusted } = await adjustPlan(plan.id, testUserId, '时间太紧', true);
    // If the same task exists in new plan, its completion should be preserved
    const newTaskKeys = (adjusted.weeklyPlans || []).flatMap((wp: any) =>
      (wp.dailyTasks || []).map((_: any, i: number) => `w${wp.week}-t${i + 1}`)
    );
    if (newTaskKeys.includes(taskKey)) {
      expect(adjusted.progress.completedTasks).toContain(taskKey);
    }
  });
});
