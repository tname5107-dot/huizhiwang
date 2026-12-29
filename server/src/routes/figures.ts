// Figures routes — public API for the Historical Figures Hall
import { Router } from 'express'
import { optionalAuth } from '../middleware/auth.js'
import { pool } from '../db/pool.js'
import { getLLMProvider } from '../services/ai/llmProvider/factory.js'
import { searchFigureChunks } from '../services/figures/vectorSearch.js'

export const figuresRouter = Router()

// GET /api/figures — List published figures, with optional filters
figuresRouter.get('/', async (req, res) => {
  try {
    const { field, era, search, page = '1', limit = '20' } = req.query
    const params: unknown[] = []
    const conditions: string[] = ["status = 'published'"]

    if (field && field !== '全部') {
      params.push(field)
      conditions.push(`fields @> $${params.length}::jsonb`)
    }
    if (era && era !== '全部') {
      params.push(`%${era}%`)
      conditions.push(`era ILIKE $${params.length}`)
    }
    if (search) {
      params.push(`%${search}%`)
      conditions.push(`(name ILIKE $${params.length} OR name_en ILIKE $${params.length})`)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const offset = (parseInt(page as string) - 1) * parseInt(limit as string)

    const { rows } = await pool.query(
      `SELECT id, name, name_en AS "nameEn", era, fields, avatar,
              LEFT(bio, 200) AS bio, quotes, status, created_at AS "createdAt", updated_at AS "updatedAt"
       FROM figures ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, parseInt(limit as string), offset]
    )

    const { rows: [{ count }] } = await pool.query(
      `SELECT COUNT(*)::int FROM figures ${whereClause}`,
      params
    )

    res.json({ items: rows, total: count })
  } catch (err) {
    console.error('GET /api/figures error:', err)
    res.status(500).json({ error: '获取名人列表失败' })
  }
})

// GET /api/figures/:id — Single figure detail with sources
figuresRouter.get('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { rows: [figure] } = await pool.query(
      `SELECT id, name, name_en AS "nameEn", era, fields, avatar, bio, quotes,
              system_prompt AS "systemPrompt", search_keywords AS "searchKeywords",
              status, created_at AS "createdAt", updated_at AS "updatedAt"
       FROM figures WHERE id = $1 AND status = 'published'`,
      [id]
    )

    if (!figure) {
      res.status(404).json({ error: '名人不存在' })
      return
    }

    // Fetch sources (without raw_text for the public view)
    const { rows: sources } = await pool.query(
      `SELECT id, source_type AS "sourceType", title, url, weight, chunk_count AS "chunkCount",
              processed_at AS "processedAt", created_at AS "createdAt"
       FROM figure_sources WHERE figure_id = $1 ORDER BY weight DESC, created_at ASC`,
      [id]
    )

    // Fetch linked published knowledge entries
    const { rows: knowledgeEntries } = await pool.query(
      `SELECT c.id AS "contentId", c.title, c.summary, c.created_at AS "createdAt",
              c.likes_count AS "likesCount", c.views_count AS "viewsCount",
              c.extra->>'sourceTypeLabel' AS "sourceTypeLabel"
       FROM contents c
       WHERE c.content_type = 'knowledge'
         AND c.extra->>'figureId' = $1
         AND c.status = 'published'
       ORDER BY c.created_at DESC`,
      [id]
    )

    res.json({ ...figure, sources, knowledgeEntries })
  } catch (err) {
    console.error('GET /api/figures/:id error:', err)
    res.status(500).json({ error: '获取名人详情失败' })
  }
})

// POST /api/figures/:id/chat — Chat with a historical figure
figuresRouter.post('/:id/chat', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const { conversationId, message } = req.body
    if (!message?.trim()) {
      res.status(400).json({ error: '消息不能为空' })
      return
    }

    const userId = req.user?.userId || null

    // 1. Load figure
    const { rows: [figure] } = await pool.query(
      `SELECT id, name, system_prompt AS "systemPrompt", status FROM figures WHERE id = $1`,
      [id]
    )
    if (!figure) {
      res.status(404).json({ error: '名人不存在' })
      return
    }
    if (figure.status !== 'published') {
      res.status(404).json({ error: '该名人暂未开放对话' })
      return
    }

    // 2. Get or create conversation
    let convId = conversationId
    if (!convId) {
      const { rows: [conv] } = await pool.query(
        "INSERT INTO ai_conversations (user_id, title) VALUES ($1, $2) RETURNING id",
        [userId, `与${figure.name}的对话`]
      )
      convId = conv.id
    }

    // 3. Fetch conversation history
    const { rows: historyRows } = await pool.query(
      `SELECT role, content FROM ai_messages
       WHERE conversation_id = $1
       ORDER BY created_at DESC LIMIT 10`,
      [convId]
    )
    const history = historyRows.reverse().map(r => ({ role: r.role as 'user' | 'assistant', content: r.content }))

    // 4. Save user message
    await pool.query(
      `INSERT INTO ai_messages (conversation_id, role, content)
       VALUES ($1, 'user', $2)`,
      [convId, message]
    )

    // 5. Build figure-specific context (RAG with graceful degradation)
    let contextChunks = ''
    let searchResults: Awaited<ReturnType<typeof searchFigureChunks>> = []
    let llmError = false
    const llm = getLLMProvider()

    try {
      const questionEmbedding = await llm.embed(message)
      searchResults = await searchFigureChunks(id, questionEmbedding, 5)
      if (searchResults.length > 0) {
        contextChunks = searchResults
          .map((r, i) => `[参考资料${i + 1}，来源: ${r.source_title}]\n${r.content}`)
          .join('\n\n')
      }
    } catch (embedErr) {
      console.warn('Figure chat: embedding/search failed, continuing without RAG context:', embedErr)
      llmError = true
    }

    // 6. Build messages for LLM
    const systemMessage = figure.systemPrompt || `你是${figure.name}，一位历史人物。请依据你的知识和风格回答问题。`
    const contextHint = contextChunks
      ? `\n\n以下是与用户问题相关的参考资料，请基于这些资料回答问题，并引用来源：\n\n${contextChunks}`
      : '\n\n注意：没有找到相关的参考资料。请基于你的身份和时代背景，诚实地回答。如果问题超出了你的知识范围，请明确说明。'

    const messages = [
      { role: 'system' as const, content: systemMessage + contextHint },
      ...history,
      { role: 'user' as const, content: message },
    ]

    // 7. Call LLM with graceful fallback
    let response: { content: string }
    try {
      response = await llm.chat(messages, { temperature: 0.5, maxTokens: 1024 })
    } catch (chatErr) {
      console.error('Figure chat: LLM call failed:', chatErr)
      llmError = true
      response = {
        content: llmError
          ? `很抱歉，我现在无法回答您的问题。AI 模型服务暂时不可用，请稍后再试。`
          : '未能获取有效回复，请重试。'
      }
    }

    // 8. Build citations (only if search succeeded)
    const citations = searchResults.length > 0 ? searchResults.map((r, i) => ({
      sourceTitle: r.source_title,
      sourceId: r.source_id,
      relevance: Math.round(r.similarity * 100) / 100,
      excerpt: r.content.slice(0, 200),
    })) : []

    // 9. Save assistant message
    await pool.query(
      `INSERT INTO ai_messages (conversation_id, role, content, citations, confidence)
       VALUES ($1, 'assistant', $2, $3, $4)`,
      [
        convId,
        response.content,
        JSON.stringify(citations),
        searchResults.length > 0 ? 0.7 : 0.3,
      ]
    )

    // Update conversation timestamp
    await pool.query('UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1', [convId])

    res.json({
      conversationId: convId,
      answer: response.content,
      citations,
      confidence: searchResults.length > 0 ? 0.7 : 0.3,
    })
  } catch (err) {
    console.error('POST /api/figures/:id/chat error:', err)
    res.status(500).json({ error: '对话失败，请稍后重试' })
  }
})

// GET /api/figures/:id/conversations — List conversations for a figure
figuresRouter.get('/:id/conversations', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params
    const userId = req.user?.userId || null

    // Find conversations that contain messages about this figure
    // We use a simple heuristic: conversations that were created via figure chat
    const { rows } = await pool.query(
      `SELECT id, title, created_at AS "createdAt", updated_at AS "updatedAt"
       FROM ai_conversations
       WHERE title LIKE $1 AND (user_id = $2 OR (user_id IS NULL AND $2 IS NULL))
       ORDER BY updated_at DESC
       LIMIT 20`,
      [`与%的对话%`, userId]
    )

    res.json(rows)
  } catch (err) {
    console.error('GET /api/figures/:id/conversations error:', err)
    res.status(500).json({ error: '获取对话列表失败' })
  }
})

// GET /api/figures/:id/conversations/:convId — Get messages for a conversation
figuresRouter.get('/:id/conversations/:convId', optionalAuth, async (req, res) => {
  try {
    const { convId } = req.params
    const { rows } = await pool.query(
      `SELECT id, role, content, citations, confidence, created_at AS "createdAt"
       FROM ai_messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC`,
      [convId]
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/figures/:id/conversations/:convId error:', err)
    res.status(500).json({ error: '获取消息失败' })
  }
})
