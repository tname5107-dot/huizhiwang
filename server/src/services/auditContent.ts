import { pool } from '../db/pool.js'
import { sanitizeText, detectPrivacyLeaks } from '../utils/sanitize.js'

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

export interface AuditResult {
  decision: ReviewDecision
  matchedKeywords: string[]
  matchedItems: string[]
  matchedFields: Record<string, string[]>
  reason: string
}

// Backward-compat alias
export type ReviewResult = AuditResult

export interface AuditFields {
  title: string
  body: string
  summary?: string
  tags?: string[]
}

function checkText(text: string): { keywords: string[]; items: string[] } {
  const lower = text.toLowerCase()
  const matchedKw: string[] = []
  const matchedIt: string[] = []

  for (const kw of keywords) {
    if (lower.includes(kw.word.toLowerCase())) {
      matchedKw.push(kw.word)
    }
  }

  for (const item of forbiddenItems) {
    let match = false
    if (item.match_type === 'phrase') {
      match = lower.includes(item.match_value.toLowerCase())
    } else if (item.match_type === 'regex') {
      try { match = new RegExp(item.match_value, 'i').test(lower) } catch { /* skip */ }
    } else if (item.match_type === 'condition') {
      try { match = new RegExp(item.match_value, 'i').test(lower) } catch { /* skip */ }
    }
    if (match) matchedIt.push(item.id)
  }

  return { keywords: matchedKw, items: matchedIt }
}

export function auditContent(fields: AuditFields): AuditResult {
  const allMatchedKeywords: string[] = []
  const allMatchedItems: string[] = []
  const matchedFields: Record<string, string[]> = {}

  const texts: { name: string; value: string }[] = [
    { name: 'title', value: fields.title || '' },
    { name: 'body', value: fields.body || '' },
    { name: 'summary', value: fields.summary || '' },
  ]

  if (fields.tags?.length) {
    texts.push({ name: 'tags', value: fields.tags.join(' ') })
  }

  for (const { name, value } of texts) {
    if (!value) continue
    const result = checkText(value)
    for (const kw of result.keywords) {
      if (!allMatchedKeywords.includes(kw)) allMatchedKeywords.push(kw)
      if (!matchedFields[name]) matchedFields[name] = []
      if (!matchedFields[name].includes(kw)) matchedFields[name].push(kw)
    }
    for (const item of result.items) {
      if (!allMatchedItems.includes(item)) allMatchedItems.push(item)
      if (!matchedFields[name]) matchedFields[name] = []
      if (!matchedFields[name].includes(item)) matchedFields[name].push(item)
    }
  }

  // Check severity of matched keywords
  const forbidWords = allMatchedKeywords.filter(kw => {
    const k = keywords.find(k => k.word === kw)
    return k?.severity === 'forbid'
  })
  const suspectWords = allMatchedKeywords.filter(kw => {
    const k = keywords.find(k => k.word === kw)
    return k?.severity === 'suspect'
  })

  if (forbidWords.length > 0 || allMatchedItems.length > 0) {
    return {
      decision: 'reject',
      matchedKeywords: forbidWords,
      matchedItems: allMatchedItems,
      matchedFields,
      reason: `命中禁止关键词(${forbidWords.join(', ')})或禁止项(${allMatchedItems.length}条)`,
    }
  }

  if (suspectWords.length > 0) {
    return {
      decision: 'escalate',
      matchedKeywords: suspectWords,
      matchedItems: [],
      matchedFields,
      reason: `命中可疑关键词: ${suspectWords.join(', ')}`,
    }
  }

  // Check for privacy leaks (IP addresses, URLs with IPs) in all text fields
  const allText = texts.map(t => t.value).filter(Boolean).join(' ')
  const privacyLeaks = detectPrivacyLeaks(allText)
  if (privacyLeaks.length > 0) {
    return {
      decision: 'escalate',
      matchedKeywords: [],
      matchedItems: [],
      matchedFields: { privacy: privacyLeaks },
      reason: `内容包含敏感信息(IP地址/链接)，已提交审核: ${privacyLeaks.join(', ')}`,
    }
  }

  return { decision: 'approve', matchedKeywords: [], matchedItems: [], matchedFields, reason: '' }
}

// Check a single text field (for comments, messages, etc.)
export function auditText(text: string): AuditResult {
  return auditContent({ title: '', body: text })
}

// Backward compatibility wrapper
export function autoReview(title: string, body: string): AuditResult {
  return auditContent({ title, body })
}
