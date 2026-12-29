// contextBuilder.ts — 上下文组装器
// 替代 ragEngine.ts 中直接拼 prompt 的逻辑
// 组装流程（按优先级）：
// 1. System prompt
// 2. 文章结构（如有 contextContentId）
// 3. 会话上下文（memoryRetriever.getSessionContext）
// 4. 追问解析（FollowUpResolver）
// 5. 跨会话记忆（memoryRetriever.getCrossSessionMemories）
// 6. 知识关联（memoryRetriever.getKnowledgeEdges）
// 7. 向量检索相关 chunks
// 8. 对话历史（最近 10 轮）
// 9. 当前用户问题

import { pool } from '../../db/pool.js'
import { getLLMProvider } from './llmProvider/factory.js'
import { getVectorStore } from './vectorStore/factory.js'
import {
  getSessionContext,
  getCrossSessionMemories,
  getKnowledgeEdges,
  type ContextState,
  type UserMemory,
  type KnowledgeEdge,
} from './memoryRetriever.js'
import { parseStructure, resolveChapterRef, getHeadingPath } from './structureParser.js'
import type { ChatMessage } from './llmProvider/interface.js'
import type { SearchResult } from './vectorStore/interface.js'

export interface BuildContextInput {
  question: string
  conversationId: string
  userId: string | null
  module?: string
  contextContentId?: string
  contextContent?: string
  contextTitle?: string
  history?: ChatMessage[]
}

export interface BuildContextOutput {
  messages: ChatMessage[]
  contextState: ContextState | null
  searchResults: SearchResult[]
  crossSessionMemories: string[]  // human-readable memory hints for display
  isFollowUp: boolean
  resolvedQuestion: string       // rewritten question if follow-up was resolved
}

const SYSTEM_PROMPT = `你是汇知网（HuiZhiWang）的AI学习助手，负责回答用户关于教育、学习、学科知识的问题。

请严格遵循以下规则：
1. 仅根据提供的参考资料回答问题，不要编造信息
2. 如果参考资料不足以回答问题，请诚实告知用户"该问题超出我的知识范围"或"暂未找到相关信息"
3. 回答时引用具体的参考资料，使用 [来源X] 的格式标注引用
4. 保持回答专业、准确、简洁，适合学生和学习者阅读
5. 用中文回答，使用友好的语气
6. 当用户询问文章结构或章节总结时，请按章节层级组织回答，每章节标注标题`

/**
 * Detect if the user's message is a follow-up question
 * and attempt to resolve the reference using session context.
 */
function resolveFollowUp(
  question: string,
  contextState: ContextState | null,
  articleChapters?: ReturnType<typeof parseStructure>
): { isFollowUp: boolean; resolvedQuestion: string } {
  const trimmed = question.trim()
  const isShort = trimmed.length < 15

  if (!isShort || !contextState) {
    return { isFollowUp: false, resolvedQuestion: trimmed }
  }

  // Pattern: "那第X章呢？"
  const chapterRefMatch = trimmed.match(/第\s*[0-9一二三四五六七八九十]+\s*章/)
  if (chapterRefMatch && articleChapters) {
    const resolved = resolveChapterRef(articleChapters, chapterRefMatch[0])
    if (resolved) {
      return {
        isFollowUp: true,
        resolvedQuestion: `请详细介绍《${contextState.contentTitle}》的${resolved.heading}的内容`,
      }
    }
  }

  // Pattern: "展开讲讲" → expand current chapter
  if (/展开|再说说|详细/.test(trimmed) && contextState.currentChapter) {
    return {
      isFollowUp: true,
      resolvedQuestion: `请详细展开讲解《${contextState.contentTitle}》中关于${contextState.chapterTitle || '当前章节'}的内容`,
    }
  }

  // Pattern: "它/这个是什么意思" → reference last concept
  if (/^(它|这|那|这个|那个)/.test(trimmed)) {
    return {
      isFollowUp: true,
      resolvedQuestion: `对于你刚才提到的内容，${trimmed.replace(/^(它|这|那|这个|那个)/, '你刚才提到的内容')}`,
    }
  }

  return { isFollowUp: false, resolvedQuestion: trimmed }
}

export async function buildContext(
  input: BuildContextInput
): Promise<BuildContextOutput> {
  const { question, conversationId, userId, module, contextContentId, contextContent, contextTitle, history = [] } = input
  const llm = getLLMProvider()
  const store = getVectorStore()

  // Step 1: Get session context (what are we currently discussing?)
  let contextState = await getSessionContext(conversationId)
  let articleText = contextContent || ''
  let articleTitle = contextTitle || ''

  // Step 2: If article context provided, parse its structure
  let articleChapters: ReturnType<typeof parseStructure> | undefined
  if (contextContentId && !articleText) {
    // Fetch article text from DB
    const { rows: [content] } = await pool.query(
      `SELECT title, body, extra FROM contents WHERE id = $1 AND status = 'published'`,
      [contextContentId]
    )
    if (content) {
      const extractedText = (content.extra?.extractedText as string) || ''
      articleText = (content.body || '') + (extractedText ? '\n\n' + extractedText : '')
      articleTitle = content.title
      // Update context state to track this article
      contextState = {
        contentId: contextContentId,
        contentTitle: content.title,
        currentChapter: undefined,
        chapterTitle: undefined,
        discussedChapters: [],
        lastReferencedChapter: undefined,
      }
    }
  }

  if (articleText) {
    articleChapters = parseStructure(articleText)
  }

  // Step 3: Resolve follow-up questions
  const { isFollowUp, resolvedQuestion } = resolveFollowUp(question, contextState, articleChapters)

  // Step 4: Embed the (potentially rewritten) question
  const queryEmbedding = await llm.embed(resolvedQuestion)

  // Step 5: Vector search for relevant chunks
  const searchResults = await store.search(queryEmbedding, 5, module ? { module: module as 'knowledge' | 'community' | 'collaboration' | 'news' } : undefined)

  // Step 6: Cross-session memory search (only for logged-in users)
  let crossSessionMemories: UserMemory[] = []
  if (userId) {
    crossSessionMemories = await getCrossSessionMemories(userId, queryEmbedding, 3)
  }

  // Step 7: Knowledge edges (only if article context)
  let knowledgeEdges: KnowledgeEdge[] = []
  if (contextContentId) {
    knowledgeEdges = await getKnowledgeEdges(contextContentId)
  }

  // Step 8: Build the context prompt
  const contextParts: string[] = []

  // Article context first (primary source)
  if (articleText) {
    contextParts.push(
      `[文章上下文] 标题: ${articleTitle || '当前文章'}\n内容: ${articleText.slice(0, 8000)}`
    )
  }

  // Search results with heading annotations
  searchResults.forEach((r, i) => {
    const headingInfo = r.metadata?.headingPath
      ? `\n所属章节: ${(r.metadata.headingPath as string[]).join(' > ')}`
      : ''
    contextParts.push(
      `[来源${i + 1}] 标题: ${r.metadata?.title || '无标题'}${headingInfo}\n内容: ${r.content}`
    )
  })

  // Cross-session memory hints
  const memoryHints: string[] = []
  crossSessionMemories.forEach((m, i) => {
    contextParts.push(
      `[历史记忆${i + 1}] 你之前学过/问过: ${m.content}`
    )
    memoryHints.push(m.content)
  })

  // Knowledge edges
  if (knowledgeEdges.length > 0) {
    const edgeSummary = knowledgeEdges
      .slice(0, 3)
      .map(e => `相关内容 (${e.edgeType}): ${(e.metadata?.title as string) || e.targetId}`)
      .join('; ')
    contextParts.push(`[关联知识] ${edgeSummary}`)
  }

  const contextStr = contextParts.join('\n\n---\n\n')

  // Step 9: Build system prompt with context awareness
  let systemPrompt = SYSTEM_PROMPT
  if (contextState) {
    systemPrompt += `\n\n当前用户正在讨论: 《${contextState.contentTitle}》`
    if (contextState.currentChapter) {
      systemPrompt += `，聚焦于第${contextState.currentChapter}章`
    }
  }
  if (memoryHints.length > 0) {
    systemPrompt += `\n用户有相关历史记忆，可据此调整回答风格。`
  }

  // Step 10: Assemble final messages
  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...(history.slice(-10)),
    {
      role: 'user',
      content: contextStr
        ? `参考资料:\n${contextStr}\n\n用户问题: ${resolvedQuestion}\n\n请基于参考资料回答，并标注引用来源。如果用户是在追问，请基于对话历史理解上下文。`
        : `用户问题: ${resolvedQuestion}\n\n注意: 未找到相关参考资料，请告知用户。`,
    },
  ]

  return {
    messages,
    contextState,
    searchResults,
    crossSessionMemories: memoryHints,
    isFollowUp,
    resolvedQuestion,
  }
}
