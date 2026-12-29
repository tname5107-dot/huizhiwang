// memoryWriter.ts — 记忆写入器
// 所有写入均为 fire-and-forget，不阻塞 /api/ai/chat 响应
// 职责：
// - writeMemory: 从 AI 回答中提取知识点，写入 user_memories
// - writeKnowledgeEdge: 写入知识边
// - updateContextState: 更新 ai_messages.context_state
// - updateConversationContext: 更新 ai_conversations 锚定
// - boostMemory: 用户反馈后更新记忆权重

import { pool } from '../../db/pool.js'
import { getLLMProvider } from './llmProvider/factory.js'
import type { ContextState } from './memoryRetriever.js'

/**
 * Extract a knowledge point from a Q&A and write to user_memories.
 * Uses LLM to summarize the "what did user learn" into a short fact,
 * then embeds and stores it.
 */
export async function writeMemory(
  userId: string,
  question: string,
  answer: string,
  contextState?: ContextState | null,
  sourceId?: string,
  sourceType: string = 'conversation'
): Promise<void> {
  try {
    const llm = getLLMProvider()

    // Extract a concise knowledge fact from the Q&A
    const extractResp = await llm.chat([
      {
        role: 'system',
        content: '从以下问答中提取一句简洁的知识点（不超过50字）。只返回知识点本身，不要额外解释。',
      },
      {
        role: 'user',
        content: `问题: ${question}\n回答: ${answer.slice(0, 500)}`,
      },
    ], { temperature: 0.1, maxTokens: 80 })

    const fact = extractResp.content.trim()
    if (!fact || fact.length < 3) return

    // Embed the fact
    const embedding = await llm.embed(fact)

    // Determine memory type
    const memoryType = question.includes('?') || question.includes('？')
      ? 'question'
      : 'topic'

    await pool.query(
      `INSERT INTO user_memories (user_id, content, embedding, source_type, source_id, memory_type)
       VALUES ($1, $2, $3::vector, $4, $5, $6)`,
      [userId, fact, formatVector(embedding), sourceType, sourceId || null, memoryType]
    )
  } catch (err) {
    // Fire-and-forget: don't propagate errors to the chat response
    console.error('writeMemory failed:', err)
  }
}

/**
 * Write a knowledge edge linking two entities.
 * Edge types: 'references' | 'discusses' | 'answers' | 'similar_to'
 * If the edge already exists, boosts its weight instead of creating a duplicate.
 */
export async function writeKnowledgeEdge(
  sourceType: string,
  sourceId: string,
  targetType: string,
  targetId: string,
  edgeType: string,
  weight: number = 0.5,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  try {
    // Check for existing edge to avoid duplicates
    const { rows: existing } = await pool.query(
      `SELECT id FROM knowledge_edges
       WHERE source_type = $1 AND source_id = $2
         AND target_type = $3 AND target_id = $4
         AND edge_type = $5
       LIMIT 1`,
      [sourceType, sourceId, targetType, targetId, edgeType]
    )

    if (existing.length > 0) {
      // Boost existing edge
      await pool.query(
        `UPDATE knowledge_edges SET weight = LEAST(weight + $1, 1.0)
         WHERE id = $2`,
        [0.1, existing[0].id]
      )
    } else {
      await pool.query(
        `INSERT INTO knowledge_edges (source_type, source_id, target_type, target_id, edge_type, weight, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [sourceType, sourceId, targetType, targetId, edgeType, weight, JSON.stringify(metadata)]
      )
    }
  } catch (err) {
    console.error('writeKnowledgeEdge failed:', err)
  }
}

/**
 * Update the context_state on the most recent AI message in a conversation.
 */
export async function updateContextState(
  conversationId: string,
  state: ContextState
): Promise<void> {
  try {
    await pool.query(
      `UPDATE ai_messages SET context_state = $1
       WHERE conversation_id = $2 AND role = 'assistant'
       ORDER BY created_at DESC LIMIT 1`,
      [JSON.stringify(state), conversationId]
    )
  } catch (err) {
    console.error('updateContextState failed:', err)
  }
}

/**
 * Update the context anchors on the conversation itself.
 */
export async function updateConversationContext(
  conversationId: string,
  contentId: string | null,
  contextType: string | null
): Promise<void> {
  try {
    await pool.query(
      `UPDATE ai_conversations SET context_content_id = $1, context_type = $2 WHERE id = $3`,
      [contentId, contextType, conversationId]
    )
  } catch (err) {
    console.error('updateConversationContext failed:', err)
  }
}

/**
 * Boost or decay a memory's importance based on user feedback.
 * "helpful" → +0.2, "not_helpful" → -0.1
 */
export async function boostMemory(
  memoryId: string,
  delta: number
): Promise<void> {
  try {
    await pool.query(
      `UPDATE user_memories
       SET importance = GREATEST(0, LEAST(1.0, importance + $1)),
           access_count = access_count + 1,
           last_accessed_at = NOW(),
           updated_at = NOW()
       WHERE id = $2`,
      [delta, memoryId]
    )
  } catch (err) {
    console.error('boostMemory failed:', err)
  }
}

function formatVector(embedding: number[]): string {
  return `[${embedding.join(',')}]`
}
