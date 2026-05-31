import { pool } from '../db/pool.js'

interface Keyword {
  word: string
  severity: 'forbid' | 'suspect' | 'safe'
}

interface ForbiddenItem {
  id: string
  match_type: 'regex' | 'phrase' | 'condition'
  match_value: string
}

let keywords: Keyword[] = []
let forbiddenItems: ForbiddenItem[] = []

export async function refreshCache(): Promise<void> {
  try {
    const { rows: kw } = await pool.query<Keyword>('SELECT word, severity FROM keywords')
    keywords = kw
    const { rows: fi } = await pool.query<ForbiddenItem>(
      "SELECT id, match_type, match_value FROM forbidden_items WHERE is_active = TRUE"
    )
    forbiddenItems = fi
    console.log(`Cache refreshed: ${keywords.length} keywords, ${forbiddenItems.length} forbidden items`)
  } catch (err) {
    console.error('Failed to refresh auto-review cache:', err)
  }
}

export type ReviewDecision = 'approve' | 'reject' | 'escalate'

export interface ReviewResult {
  decision: ReviewDecision
  matchedKeywords: string[]
  matchedItems: string[]
  reason: string
}

export function autoReview(title: string, body: string): ReviewResult {
  const text = `${title} ${body}`.toLowerCase()
  const matchedForbidWords: string[] = []
  const matchedSuspectWords: string[] = []
  const matchedItems: string[] = []

  for (const kw of keywords) {
    if (text.includes(kw.word.toLowerCase())) {
      if (kw.severity === 'forbid') {
        matchedForbidWords.push(kw.word)
      } else if (kw.severity === 'suspect') {
        matchedSuspectWords.push(kw.word)
      }
    }
  }

  for (const item of forbiddenItems) {
    let match = false
    if (item.match_type === 'phrase') {
      match = text.includes(item.match_value.toLowerCase())
    } else if (item.match_type === 'regex') {
      try {
        match = new RegExp(item.match_value, 'i').test(text)
      } catch { /* skip invalid regex */ }
    } else if (item.match_type === 'condition') {
      // Condition items are treated as regex for safety (new Function is RCE)
      try {
        match = new RegExp(item.match_value, 'i').test(text)
      } catch { /* skip invalid condition */ }
    }
    if (match) matchedItems.push(item.id)
  }

  if (matchedForbidWords.length > 0 || matchedItems.length > 0) {
    return {
      decision: 'reject',
      matchedKeywords: matchedForbidWords,
      matchedItems,
      reason: `命中禁止关键词(${matchedForbidWords.join(', ')})或禁止项(${matchedItems.length}条)`,
    }
  }

  if (matchedSuspectWords.length > 0) {
    return {
      decision: 'escalate',
      matchedKeywords: matchedSuspectWords,
      matchedItems: [],
      reason: `命中可疑关键词: ${matchedSuspectWords.join(', ')}`,
    }
  }

  return { decision: 'approve', matchedKeywords: [], matchedItems: [], reason: '' }
}
