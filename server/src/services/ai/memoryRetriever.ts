// memoryRetriever.ts — 记忆检索器
// 三种检索方法，在每次 chat 请求时依次调用：
// 1. getSessionContext — 当前对话的上下文状态
// 2. getCrossSessionMemories — 用户历史上的相关记忆（向量搜索）
// 3. getKnowledgeEdges — 跟当前内容有关联的知识边

import { pool } from '../../db/pool.js'

export interface ContextState {
  contentId: string
  contentTitle: string
  currentChapter?: number
  chapterTitle?: string
  discussedChapters: number[]
  lastReferencedChapter?: number
}

export interface UserMemory {
  id: string
  content: string
  sourceType: string
  memoryType: 'topic' | 'fact' | 'preference' | 'question'
  importance: number
  similarity: number
  createdAt: string
}

export interface KnowledgeEdge {
  id: string
  sourceType: string
  sourceId: string
  targetType: string
  targetId: string
  edgeType: 'references' | 'discusses' | 'answers' | 'similar_to'
  weight: number
  metadata: Record<string, unknown>
}

/**
 * Get the current context state for a conversation.
 * Reads the most recent ai_message with non-null context_state.
 */
export async function getSessionContext(
  convId: string
): Promise<ContextState | null> {
  const { rows } = await pool.query(
    `SELECT context_state FROM ai_messages
     WHERE conversation_id = $1 AND context_state IS NOT NULL
     ORDER BY created_at DESC LIMIT 1`,
    [convId]
  )
  if (!rows.length || !rows[0].context_state) return null

  const cs = rows[0].context_state as ContextState
  return {
    contentId: cs.contentId,
    contentTitle: cs.contentTitle,
    currentChapter: cs.currentChapter,
    chapterTitle: cs.chapterTitle,
    discussedChapters: cs.discussedChapters || [],
    lastReferencedChapter: cs.lastReferencedChapter,
  }
}

/**
 * Search user_memories for memories related to the current query.
 * Uses pgvector cosine similarity search.
 */
export async function getCrossSessionMemories(
  userId: string,
  queryEmbedding: number[],
  topK: number = 5
): Promise<UserMemory[]> {
  const { rows } = await pool.query(
    `SELECT id, content, source_type AS "sourceType", memory_type AS "memoryType",
            importance,
            1 - (embedding <=> $1::vector) AS similarity,
            created_at AS "createdAt"
     FROM user_memories
     WHERE user_id = $2 AND embedding IS NOT NULL
     ORDER BY embedding <=> $1::vector
     LIMIT $3`,
    [formatVector(queryEmbedding), userId, topK]
  )
  return rows
}

/**
 * Get knowledge edges related to a content item.
 * Finds edges where the content is source or target.
 */
export async function getKnowledgeEdges(
  contentId: string
): Promise<KnowledgeEdge[]> {
  const { rows } = await pool.query(
    `SELECT id, source_type AS "sourceType", source_id AS "sourceId",
            target_type AS "targetType", target_id AS "targetId",
            edge_type AS "edgeType", weight, metadata
     FROM knowledge_edges
     WHERE (source_type = 'content' AND source_id = $1)
        OR (target_type = 'content' AND target_id = $1)
     ORDER BY weight DESC
     LIMIT 20`,
    [contentId]
  )
  return rows
}

/**
 * Get knowledge edges for a user (questions they asked, discussions they were in).
 */
export async function getKnowledgeEdgesForUser(
  userId: string
): Promise<KnowledgeEdge[]> {
  const { rows } = await pool.query(
    `SELECT id, source_type AS "sourceType", source_id AS "sourceId",
            target_type AS "targetType", target_id AS "targetId",
            edge_type AS "edgeType", weight, metadata
     FROM knowledge_edges
     WHERE (source_type = 'user' AND source_id = $1)
        OR (target_type = 'user' AND target_id = $1)
     ORDER BY weight DESC
     LIMIT 20`,
    [userId]
  )
  return rows
}

/** Format a number array as a pgvector literal: [0.1,0.2,0.3] */
function formatVector(embedding: number[]): string {
  return `[${embedding.join(',')}]`
}
