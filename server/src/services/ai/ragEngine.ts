// RAG Engine — orchestrates the full Retrieval-Augmented Generation pipeline
// Flow: contextBuilder (session + memory + follow-up + search) → LLM → citations + confidence
import { getLLMProvider } from './llmProvider/factory.js'
import { buildCitations, calculateConfidence } from './citationManager.js'
import { buildContext, type BuildContextInput, type BuildContextOutput } from './contextBuilder.js'
import type { ChatMessage } from './llmProvider/interface.js'
import type { Citation } from './citationManager.js'

export interface RAGInput {
  question: string
  module?: 'knowledge' | 'community' | 'collaboration' | 'news'
  history?: ChatMessage[]
  contextContent?: string
  contextTitle?: string
  /** Added for contextBuilder: conversation ID for session context */
  conversationId?: string
  /** Added for contextBuilder: user ID for cross-session memory */
  userId?: string | null
  /** Added for contextBuilder: article ID for knowledge edges */
  contextContentId?: string
}

interface StructuredSummary {
  title: string
  chapters: Array<{ heading: string; level: number; summary: string }>
}

export interface RAGOutput {
  answer: string
  citations: Citation[]
  confidence: number
  contextState: import('./memoryRetriever.js').ContextState | null
  structuredSummary?: StructuredSummary
  suggestedFollowUps: string[]
  relatedMemories: string[]
}

export async function runRAG(input: RAGInput): Promise<RAGOutput> {
  const { question, module, history = [], conversationId, userId, contextContentId } = input
  const llm = getLLMProvider()

  // Step 1: Build full context via contextBuilder
  const ctx: BuildContextOutput = await buildContext({
    question,
    conversationId: conversationId || 'temp',
    userId: userId || null,
    module,
    contextContentId,
    contextContent: input.contextContent,
    contextTitle: input.contextTitle,
    history: history.map(h => ({ role: h.role, content: h.content })),
  })

  // Step 2: Build citations from search results
  const citations = buildCitations(ctx.searchResults)

  // Step 3: Call LLM
  const response = await llm.chat(ctx.messages, { temperature: 0.3, maxTokens: 1024 })

  // Step 4: Calculate confidence
  const confidence = calculateConfidence(ctx.searchResults, response.content)

  // Step 5: Generate structured summary if it looks like a summary request
  let structuredSummary: StructuredSummary | undefined
  if (/总结|摘要|概括|大纲/.test(question) && ctx.contextState) {
    structuredSummary = await tryGenerateStructuredSummary(
      response.content,
      ctx.contextState.contentTitle
    )
  }

  // Step 6: Generate follow-up suggestions
  const suggestedFollowUps: string[] = []
  if (ctx.contextState) {
    const chapters = ctx.contextState.discussedChapters || []
    if (chapters.length > 0) {
      suggestedFollowUps.push('展开当前章节')
    }
    if (ctx.contextState.currentChapter !== undefined && chapters.indexOf(ctx.contextState.currentChapter) === -1) {
      suggestedFollowUps.push(`第${ctx.contextState.currentChapter + 1}章讲了什么？`)
    }
    if (suggestedFollowUps.length < 2) {
      suggestedFollowUps.push('举个例子说明')
    }
    if (suggestedFollowUps.length < 3) {
      suggestedFollowUps.push('还有什么相关的知识？')
    }
  } else {
    suggestedFollowUps.push('举个例子说明', '跟我之前学过的有什么关系？')
  }

  return {
    answer: response.content,
    citations,
    confidence,
    contextState: ctx.contextState,
    structuredSummary,
    suggestedFollowUps: suggestedFollowUps.slice(0, 3),
    relatedMemories: ctx.crossSessionMemories,
  }
}

/** Try to parse the AI answer into chapter-level structured summary */
async function tryGenerateStructuredSummary(
  answer: string,
  title: string
): Promise<StructuredSummary | undefined> {
  // Simple heuristic: if the answer contains multiple chapter-like headings, parse them
  const headingRegex = /(?:第[一二三四五六七八九十\d]+章[：:]\s*.+?|##\s*.+?)(?=\n|$)/g
  const headings = answer.match(headingRegex)
  if (!headings || headings.length < 2) return undefined

  const chapters = answer
    .split(/(?=第[一二三四五六七八九十\d]+章[：:])/)
    .filter(s => s.trim())
    .map(s => {
      const headingMatch = s.match(/^(.+?)[\n\r]/)
      return {
        heading: headingMatch ? headingMatch[1].trim() : s.slice(0, 40),
        level: 2,
        summary: s.replace(/^.+?[\n\r]+/, '').slice(0, 200).trim(),
      }
    })

  if (chapters.length < 2) return undefined

  return { title, chapters }
}
