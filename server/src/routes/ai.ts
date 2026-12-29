// AI Q&A routes — chat, conversation history, feedback
import { Router } from 'express'
import { authenticate, optionalAuth } from '../middleware/auth.js'
import { pool } from '../db/pool.js'
import { runRAG } from '../services/ai/ragEngine.js'
import { searchFigureChunks } from '../services/figures/vectorSearch.js'
import { getLLMProvider } from '../services/ai/llmProvider/factory.js'

export const aiRouter = Router()

// POST /api/ai/chat — Send a message and get AI response with RAG (now with memory)
// Supports optional figureId for historical figure personas
aiRouter.post('/chat', optionalAuth, async (req, res) => {
  try {
    const { conversationId, message, module, contextContentId, figureId } = req.body
    if (!message?.trim()) {
      res.status(400).json({ error: '消息不能为空' })
      return
    }

    const userId = req.user?.userId || null
    let convId = conversationId

    // Create conversation if needed (first message)
    if (!convId) {
      const { rows: [conv] } = await pool.query(
        'INSERT INTO ai_conversations (user_id, title) VALUES ($1, $2) RETURNING id',
        [userId, message.slice(0, 50)]
      )
      convId = conv.id
    }

    // Fetch recent conversation history for multi-turn context
    const { rows: historyRows } = await pool.query(
      `SELECT role, content FROM ai_messages
       WHERE conversation_id = $1
       ORDER BY created_at DESC LIMIT 10`,
      [convId]
    )
    const history = historyRows.reverse().map(r => ({ role: r.role as 'user' | 'assistant', content: r.content }))

    // Save user message
    await pool.query(
      `INSERT INTO ai_messages (conversation_id, role, content)
       VALUES ($1, 'user', $2)`,
      [convId, message]
    )

    // Update conversation title on first exchange
    if (history.length === 0) {
      await pool.query(
        'UPDATE ai_conversations SET title = $1 WHERE id = $2',
        [message.slice(0, 50), convId]
      )
    }

    // If figureId provided, use figure persona instead of standard RAG
    if (figureId) {
      try {
        const { rows: [figure] } = await pool.query(
          `SELECT name, system_prompt AS "systemPrompt", status FROM figures WHERE id = $1`,
          [figureId]
        )
        if (figure && figure.status === 'published') {
          const llm = getLLMProvider()
          const questionEmbedding = await llm.embed(message)
          const figureResults = await searchFigureChunks(figureId, questionEmbedding, 5)

          let contextChunks = ''
          if (figureResults.length > 0) {
            contextChunks = figureResults
              .map((r, i) => `[参考资料${i + 1}，来源: ${r.source_title}]\n${r.content}`)
              .join('\n\n')
          }

          const systemMsg = figure.systemPrompt || `你是${figure.name}，一位历史人物。`
          const contextHint = contextChunks
            ? `\n\n以下是与用户问题相关的参考资料，请基于这些资料回答问题，并引用来源：\n\n${contextChunks}`
            : '\n\n注意：没有找到相关的参考资料。请基于你的身份和时代背景，诚实地回答。'

          const messages = [
            { role: 'system' as const, content: systemMsg + contextHint },
            ...history,
            { role: 'user' as const, content: message },
          ]

          const response = await llm.chat(messages, { temperature: 0.5, maxTokens: 1024 })

          const citations = figureResults.map((r, i) => ({
            sourceTitle: r.source_title,
            sourceId: r.source_id,
            relevance: Math.round(r.similarity * 100) / 100,
            excerpt: r.content.slice(0, 200),
          }))

          await pool.query(
            `INSERT INTO ai_messages (conversation_id, role, content, citations, confidence)
             VALUES ($1, 'assistant', $2, $3, $4)`,
            [convId, response.content, JSON.stringify(citations),
             figureResults.length > 0 ? 0.7 : 0.3]
          )

          await pool.query('UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1', [convId])

          res.json({
            conversationId: convId,
            answer: response.content,
            citations,
            confidence: figureResults.length > 0 ? 0.7 : 0.3,
          })
          return
        }
      } catch (figErr) {
        console.warn('Figure chat fallback failed, using standard RAG:', figErr)
        // Fall through to standard RAG
      }
    }

    // Fetch article content if contextContentId provided (for article-embedded AI Q&A)
    let contextContent: string | undefined
    let contextTitle: string | undefined
    if (contextContentId) {
      try {
        const { rows: [content] } = await pool.query(
          `SELECT title, body, extra FROM contents WHERE id = $1 AND status = 'published'`,
          [contextContentId]
        )
        if (content) {
          const extractedText = (content.extra?.extractedText as string) || ''
          contextContent = (content.body || '') + (extractedText ? '\n\n' + extractedText : '')
          contextTitle = content.title
        }
      } catch (err) {
        console.warn('Failed to fetch context content:', err)
      }
    }

    // Run enhanced RAG pipeline (now with contextBuilder internally)
    const result = await runRAG({
      question: message,
      module: module || undefined,
      history,
      contextContent,
      contextTitle,
      conversationId: convId,
      userId,
      contextContentId,
    })

    // Save assistant message (with context_state)
    await pool.query(
      `INSERT INTO ai_messages (conversation_id, role, content, citations, confidence, context_state)
       VALUES ($1, 'assistant', $2, $3, $4, $5)`,
      [convId, result.answer, JSON.stringify(result.citations), result.confidence,
       result.contextState ? JSON.stringify(result.contextState) : null]
    )

    // Update conversation timestamp
    await pool.query(
      'UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1',
      [convId]
    )

    // --- Fire-and-forget memory writes (don't block response) ---
    const { writeMemory, writeKnowledgeEdge, updateContextState, updateConversationContext } =
      await import('../services/ai/memoryWriter.js')

    if (userId && contextContentId) {
      writeMemory(userId, message, result.answer, result.contextState, contextContentId, 'content').catch(() => {})
      writeKnowledgeEdge('content', contextContentId, 'user', userId, 'discusses', 0.5, { title: contextTitle }).catch(() => {})
      updateConversationContext(convId, contextContentId, 'article').catch(() => {})
    } else if (userId) {
      writeMemory(userId, message, result.answer, result.contextState).catch(() => {})
    }
    if (result.contextState) {
      updateContextState(convId, result.contextState).catch(() => {})
    }
    // --- End fire-and-forget ---

    res.json({
      conversationId: convId,
      answer: result.answer,
      citations: result.citations,
      confidence: result.confidence,
      contextState: result.contextState,
      structuredSummary: result.structuredSummary,
      suggestedFollowUps: result.suggestedFollowUps,
      relatedMemories: result.relatedMemories,
    })
  } catch (err) {
    console.error('POST /api/ai/chat error:', err)
    res.status(500).json({ error: 'AI 回答失败，请稍后重试' })
  }
})

// GET /api/ai/conversations — List user's conversations
aiRouter.get('/conversations', optionalAuth, async (req, res) => {
  try {
    const userId = req.user?.userId || null
    const { rows } = await pool.query(
      `SELECT id, title, created_at AS "createdAt", updated_at AS "updatedAt"
       FROM ai_conversations
       WHERE user_id = $1 OR (user_id IS NULL AND $1 IS NULL)
       ORDER BY updated_at DESC
       LIMIT 50`,
      [userId]
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/ai/conversations error:', err)
    res.status(500).json({ error: '获取对话列表失败' })
  }
})

// GET /api/ai/conversations/:id — Get messages for a conversation
aiRouter.get('/conversations/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { rows } = await pool.query(
      `SELECT id, role, content, citations, confidence, feedback, created_at AS "createdAt"
       FROM ai_messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC`,
      [id]
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/ai/conversations/:id error:', err)
    res.status(500).json({ error: '获取消息失败' })
  }
})

// DELETE /api/ai/conversations/:id — Delete a conversation (auth required)
aiRouter.delete('/conversations/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user!.userId

    // Verify ownership
    const { rows: [conv] } = await pool.query(
      'SELECT user_id FROM ai_conversations WHERE id = $1',
      [id]
    )
    if (!conv) {
      res.status(404).json({ error: '对话不存在' })
      return
    }
    if (conv.user_id && conv.user_id !== userId) {
      res.status(403).json({ error: '无权删除此对话' })
      return
    }

    // CASCADE deletes messages
    await pool.query('DELETE FROM ai_conversations WHERE id = $1', [id])
    res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/ai/conversations/:id error:', err)
    res.status(500).json({ error: '删除失败' })
  }
})

// POST /api/ai/feedback — Submit feedback, now also boosts memory weight
aiRouter.post('/feedback', authenticate, async (req, res) => {
  try {
    const { messageId, feedback } = req.body
    if (!messageId || !['helpful', 'not_helpful'].includes(feedback)) {
      res.status(400).json({ error: '参数无效' })
      return
    }

    const { rowCount } = await pool.query(
      "UPDATE ai_messages SET feedback = $1 WHERE id = $2 AND role = 'assistant'",
      [feedback, messageId]
    )
    if (rowCount === 0) {
      res.status(404).json({ error: '消息不存在或不是AI回复' })
      return
    }

    // Fire-and-forget: boost related memory
    const { boostMemory } = await import('../services/ai/memoryWriter.js')

    pool.query(
      `SELECT um.id FROM user_memories um
       JOIN ai_messages am ON am.context_state->>'contentId' = um.source_id::text
       WHERE am.id = $1 AND um.user_id = $2
       LIMIT 1`,
      [messageId, req.user!.userId]
    ).then(({ rows }) => {
      if (rows.length > 0) {
        const delta = feedback === 'helpful' ? 0.2 : -0.1
        boostMemory(rows[0].id, delta).catch(() => {})
      }
    }).catch(() => {})

    res.json({ ok: true })
  } catch (err) {
    console.error('POST /api/ai/feedback error:', err)
    res.status(500).json({ error: '提交反馈失败' })
  }
})

// POST /api/ai/vision — Analyze an image using Vision API
aiRouter.post('/vision', optionalAuth, async (req, res) => {
  try {
    const { imageBase64, prompt, mimeType } = req.body
    if (!imageBase64) {
      res.status(400).json({ error: '请提供图片数据 (imageBase64)' })
      return
    }

    // Dynamically import vision provider (may not be configured)
    const { analyzeImage } = await import('../services/ai/visionProvider/arkVision.js')
    const result = await analyzeImage({
      imageBase64,
      mimeType: mimeType || 'image/png',
      prompt: prompt || '请详细描述这张图片的内容，包括文字、图表、人物、场景等所有可见信息。',
      systemPrompt: '你是一个教育领域的视觉分析助手，擅长识别教材、笔记、试卷、图表等教育相关图片。请用中文回答，描述准确、详实。',
    })

    res.json({
      text: result.text,
      usage: result.usage,
    })
  } catch (err) {
    console.error('POST /api/ai/vision error:', err)
    const message = err instanceof Error ? err.message : '图片分析失败'
    res.status(500).json({ error: message })
  }
})

// POST /api/ai/admin/index — Trigger full reindex (admin only)
aiRouter.post('/admin/index', authenticate, async (req, res) => {
  try {
    if (req.user!.role !== 'admin') {
      res.status(403).json({ error: '需要管理员权限' })
      return
    }

    // Import dynamically to avoid circular dependency at module load
    const { indexAllPublished } = await import('../services/knowledgeSync/indexer.js')

    // Respond immediately, run indexing in background
    res.json({ message: '全量索引已开始，请稍后查看日志' })

    indexAllPublished().catch((err: unknown) => console.error('Full reindex failed:', err))
  } catch (err) {
    console.error('POST /api/ai/admin/index error:', err)
    res.status(500).json({ error: '索引触发失败' })
  }
})
