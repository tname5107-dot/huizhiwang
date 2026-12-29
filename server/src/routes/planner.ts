import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { profileSchema, answerSchema, feedbackSchema, progressSchema, stuckSchema } from '../validators/planner.js';
import {
  startDiagnosis,
  continueDiagnosis,
  summarizeDiagnosis,
  generatePlan,
  getPlans,
  getPlanById,
  adjustPlan,
  updateProgress,
  deletePlan,
  markStuck,
} from '../services/ai/plannerService.js';

export const plannerRouter = Router();

// All routes require authentication
plannerRouter.use(authenticate);

// ============ Diagnosis ============

plannerRouter.post('/diagnosis/start', async (req, res) => {
  try {
    const parsed = profileSchema.safeParse(req.body.profile);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await startDiagnosis({ ...parsed.data, userId: req.user!.userId });
    res.json(result);
  } catch (err: any) {
    console.error('POST /diagnosis/start error:', err);
    res.status(500).json({ error: '诊断启动失败，请重试' });
  }
});

plannerRouter.post('/diagnosis/continue', async (req, res) => {
  try {
    const parsed = answerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await continueDiagnosis(parsed.data.sessionId, parsed.data.answer);
    res.json(result);
  } catch (err: any) {
    console.error('POST /diagnosis/continue error:', err);
    res.status(500).json({ error: '对话处理失败，请重试' });
  }
});

plannerRouter.post('/diagnosis/summarize', async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId || typeof sessionId !== 'string') {
      res.status(400).json({ error: '缺少 sessionId' });
      return;
    }
    const result = await summarizeDiagnosis(sessionId);
    res.json(result);
  } catch (err: any) {
    console.error('POST /diagnosis/summarize error:', err);
    res.status(500).json({ error: '诊断总结失败，请重试' });
  }
});

// ============ Plan Generation ============

plannerRouter.post('/generate-plan', async (req, res) => {
  try {
    const { sessionId } = req.body;
    if (!sessionId || typeof sessionId !== 'string') {
      res.status(400).json({ error: '缺少 sessionId' });
      return;
    }
    const result = await generatePlan(sessionId, req.user!.userId);
    res.status(201).json(result);
  } catch (err: any) {
    console.error('POST /generate-plan error:', err);
    res.status(500).json({ error: '计划生成失败，请重试' });
  }
});

// ============ Plan CRUD ============

plannerRouter.get('/plans', async (req, res) => {
  try {
    const { status, subject, page, limit } = req.query;
    const result = await getPlans(req.user!.userId, {
      status: status as string | undefined,
      subject: subject as string | undefined,
      page: page ? parseInt(page as string) : 1,
      limit: limit ? parseInt(limit as string) : 10,
    });
    res.json(result);
  } catch (err: any) {
    console.error('GET /plans error:', err);
    res.status(500).json({ error: '获取计划列表失败' });
  }
});

plannerRouter.get('/plans/:id', async (req, res) => {
  try {
    const plan = await getPlanById(req.params.id, req.user!.userId);
    if (!plan) {
      res.status(404).json({ error: '计划不存在' });
      return;
    }
    res.json({ plan });
  } catch (err: any) {
    console.error('GET /plans/:id error:', err);
    res.status(500).json({ error: '获取计划详情失败' });
  }
});

plannerRouter.post('/plans/:id/adjust', async (req, res) => {
  try {
    const parsed = feedbackSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await adjustPlan(
      req.params.id,
      req.user!.userId,
      parsed.data.feedback,
      parsed.data.preserveProgress
    );
    res.json(result);
  } catch (err: any) {
    console.error('POST /plans/:id/adjust error:', err);
    res.status(500).json({ error: err.message || '计划调整失败' });
  }
});

plannerRouter.patch('/plans/:id/progress', async (req, res) => {
  try {
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await updateProgress(req.params.id, req.user!.userId, parsed.data);
    res.json(result);
  } catch (err: any) {
    console.error('PATCH /plans/:id/progress error:', err);
    res.status(500).json({ error: '更新进度失败' });
  }
});

plannerRouter.delete('/plans/:id', async (req, res) => {
  try {
    await deletePlan(req.params.id, req.user!.userId);
    res.json({ ok: true });
  } catch (err: any) {
    console.error('DELETE /plans/:id error:', err);
    res.status(500).json({ error: '删除计划失败' });
  }
});

plannerRouter.post('/plans/:id/stuck', async (req, res) => {
  try {
    const parsed = stuckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: '输入数据无效', details: parsed.error.flatten() });
      return;
    }
    const result = await markStuck(
      req.params.id,
      req.user!.userId,
      parsed.data.nodeId,
      parsed.data.description
    );
    res.json(result);
  } catch (err: any) {
    console.error('POST /plans/:id/stuck error:', err);
    res.status(500).json({ error: '卡点分析失败' });
  }
});
