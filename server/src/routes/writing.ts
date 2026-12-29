// Writing assistant routes — AI 写作助手 API
import { Router } from 'express'
import { optionalAuth } from '../middleware/auth.js'
import {
  polish,
  format,
  generateOutline,
  generateCitations,
  analyzeStructure,
} from '../services/ai/writingService.js'

export const writingRouter = Router()

// POST /api/writing/polish — 润色文本
writingRouter.post('/polish', optionalAuth, async (req, res) => {
  try {
    const { text, style } = req.body
    if (!text?.trim()) {
      res.status(400).json({ error: '文本不能为空' })
      return
    }
    if (text.length > 10000) {
      res.status(400).json({ error: '文本过长，最多 10000 字符' })
      return
    }
    const result = await polish({ text, style })
    res.json(result)
  } catch (err: any) {
    console.error('Writing polish error:', err)
    res.status(500).json({ error: '润色失败，请稍后重试' })
  }
})

// POST /api/writing/format — 排版格式化
writingRouter.post('/format', optionalAuth, async (req, res) => {
  try {
    const { text } = req.body
    if (!text?.trim()) {
      res.status(400).json({ error: '文本不能为空' })
      return
    }
    if (text.length > 10000) {
      res.status(400).json({ error: '文本过长，最多 10000 字符' })
      return
    }
    const result = await format({ text })
    res.json(result)
  } catch (err: any) {
    console.error('Writing format error:', err)
    res.status(500).json({ error: '排版失败，请稍后重试' })
  }
})

// POST /api/writing/outline — 生成提纲
writingRouter.post('/outline', optionalAuth, async (req, res) => {
  try {
    const { topic, level } = req.body
    if (!topic?.trim()) {
      res.status(400).json({ error: '主题不能为空' })
      return
    }
    if (topic.length > 500) {
      res.status(400).json({ error: '主题过长，最多 500 字符' })
      return
    }
    const result = await generateOutline({ topic, level })
    res.json(result)
  } catch (err: any) {
    console.error('Writing outline error:', err)
    res.status(500).json({ error: '提纲生成失败，请稍后重试' })
  }
})

// POST /api/writing/citations — 生成引用建议
writingRouter.post('/citations', optionalAuth, async (req, res) => {
  try {
    const { text } = req.body
    if (!text?.trim()) {
      res.status(400).json({ error: '文本不能为空' })
      return
    }
    if (text.length > 10000) {
      res.status(400).json({ error: '文本过长，最多 10000 字符' })
      return
    }
    const result = await generateCitations(text)
    res.json(result)
  } catch (err: any) {
    console.error('Writing citations error:', err)
    res.status(500).json({ error: '引用生成失败，请稍后重试' })
  }
})

// POST /api/writing/analyze — 分析文本结构
writingRouter.post('/analyze', optionalAuth, async (req, res) => {
  try {
    const { text } = req.body
    if (!text?.trim()) {
      res.status(400).json({ error: '文本不能为空' })
      return
    }
    const result = analyzeStructure(text)
    res.json(result)
  } catch (err: any) {
    console.error('Writing analyze error:', err)
    res.status(500).json({ error: '分析失败' })
  }
})
