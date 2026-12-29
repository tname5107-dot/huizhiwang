// 学习路径路由 — /api/learning-paths
import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import {
  generatePath, getPath, listUserPaths, updateProgress, deletePath, archivePath,
} from '../services/ai/learningPathService.js'

export const learningPathsRouter = Router()

// POST /api/learning-paths — 生成新的学习路径
learningPathsRouter.post('/', authenticate, async (req, res) => {
  try {
    const { topic, difficulty } = req.body
    if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
      res.status(400).json({ error: '请提供学习主题' })
      return
    }
    if (topic.trim().length > 200) {
      res.status(400).json({ error: '主题描述不能超过200字' })
      return
    }

    const validDifficulties = ['beginner', 'intermediate', 'advanced']
    const diff = validDifficulties.includes(difficulty)
      ? (difficulty as 'beginner' | 'intermediate' | 'advanced')
      : 'intermediate'

    const path = await generatePath(req.user!.userId, topic.trim(), diff)
    res.status(201).json(path)
  } catch (err: any) {
    console.error('POST /api/learning-paths error:', err)
    res.status(500).json({ error: err.message || '生成学习路径失败' })
  }
})

// GET /api/learning-paths — 获取用户的所有学习路径
learningPathsRouter.get('/', authenticate, async (req, res) => {
  try {
    const status = req.query.status as string | undefined
    const paths = await listUserPaths(req.user!.userId, status)
    res.json({ items: paths })
  } catch (err) {
    console.error('GET /api/learning-paths error:', err)
    res.status(500).json({ error: '获取学习路径失败' })
  }
})

// GET /api/learning-paths/:id — 获取单个学习路径
learningPathsRouter.get('/:id', authenticate, async (req, res) => {
  try {
    const path = await getPath(req.params.id, req.user!.userId)
    if (!path) {
      res.status(404).json({ error: '学习路径不存在' })
      return
    }
    res.json(path)
  } catch (err) {
    console.error('GET /api/learning-paths/:id error:', err)
    res.status(500).json({ error: '获取学习路径失败' })
  }
})

// PUT /api/learning-paths/:id/progress — 更新学习进度
learningPathsRouter.put('/:id/progress', authenticate, async (req, res) => {
  try {
    const { completedNodes, currentNode } = req.body

    if (!Array.isArray(completedNodes)) {
      res.status(400).json({ error: 'completedNodes 必须是数组' })
      return
    }

    const path = await getPath(req.params.id, req.user!.userId)
    if (!path) {
      res.status(404).json({ error: '学习路径不存在' })
      return
    }

    const progress = {
      completedNodes,
      currentNode: currentNode || null,
      ...(path.progress.startedAt ? {} : { startedAt: new Date().toISOString() }),
      ...(completedNodes.length === path.nodes.length ? { completedAt: new Date().toISOString() } : {}),
    }

    const updated = await updateProgress(req.params.id, req.user!.userId, progress)
    if (!updated) {
      res.status(404).json({ error: '学习路径不存在' })
      return
    }
    res.json(updated)
  } catch (err) {
    console.error('PUT /api/learning-paths/:id/progress error:', err)
    res.status(500).json({ error: '更新进度失败' })
  }
})

// PUT /api/learning-paths/:id/archive — 归档学习路径
learningPathsRouter.put('/:id/archive', authenticate, async (req, res) => {
  try {
    const ok = await archivePath(req.params.id, req.user!.userId)
    if (!ok) {
      res.status(404).json({ error: '学习路径不存在或已归档' })
      return
    }
    res.json({ success: true })
  } catch (err) {
    console.error('PUT /api/learning-paths/:id/archive error:', err)
    res.status(500).json({ error: '归档失败' })
  }
})

// DELETE /api/learning-paths/:id — 删除学习路径
learningPathsRouter.delete('/:id', authenticate, async (req, res) => {
  try {
    const ok = await deletePath(req.params.id, req.user!.userId)
    if (!ok) {
      res.status(404).json({ error: '学习路径不存在' })
      return
    }
    res.json({ success: true })
  } catch (err) {
    console.error('DELETE /api/learning-paths/:id error:', err)
    res.status(500).json({ error: '删除失败' })
  }
})
