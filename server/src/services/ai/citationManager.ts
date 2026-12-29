// Citation manager — builds citation links from search results and calculates confidence scores
import type { SearchResult } from './vectorStore/interface.js'

export interface Citation {
  contentId: string
  title: string
  module: string
  url: string
  relevance: number
  excerpt: string
}

/** Map content_type to frontend URL path segment */
const MODULE_PATH: Record<string, string> = {
  knowledge: 'zhizhiwu',
  community: 'community',
  collaboration: 'collaboration',
  news: 'news',
}

/** Build citation objects with clickable URLs from search results */
export function buildCitations(results: SearchResult[]): Citation[] {
  return results.map(r => {
    const module = (r.metadata.module as string) || 'knowledge'
    return {
      contentId: r.contentId,
      title: (r.metadata.title as string) || '未命名文档',
      module,
      url: `/${MODULE_PATH[module] || module}/${r.contentId}`,
      relevance: Math.round(r.similarity * 100) / 100,
      excerpt: r.content.slice(0, 200) + (r.content.length > 200 ? '...' : ''),
    }
  })
}

/** Calculate a confidence score (0-1) based on search results and LLM response */
export function calculateConfidence(results: SearchResult[], llmContent: string): number {
  if (results.length === 0) return 0

  const maxSim = Math.max(...results.map(r => r.similarity))
  const avgSim = results.reduce((sum, r) => sum + r.similarity, 0) / results.length

  // Composite: 60% max similarity + 40% average similarity
  const vectorConfidence = maxSim * 0.6 + avgSim * 0.4

  // If LLM response contains uncertainty markers, cap confidence low
  const uncertaintyPatterns = [
    /不确定/, /不清楚/, /无法确定/, /可能/,
    /I don't know/, /not sure/, /cannot determine/,
  ]
  const hasUncertainty = uncertaintyPatterns.some(p => p.test(llmContent))

  if (hasUncertainty) return Math.min(vectorConfidence, 0.3)
  if (maxSim < 0.5) return Math.min(vectorConfidence, 0.4)

  return Math.round(vectorConfidence * 100) / 100
}
