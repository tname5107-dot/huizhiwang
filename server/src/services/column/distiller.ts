// Column V2 — Distillation engine
// Pipeline: exact dedup (MD5) → semantic dedup (pgvector cosine) → AI clustering → hotness scoring
// Output: candidate_questions ready for admin selection
import { pool } from '../../db/pool.js'
import { getLLMProvider } from '../ai/llmProvider/factory.js'
import { createHash } from 'crypto'

export interface DistillerStats {
  totalSourceItems: number
  exactDupRemoved: number
  semanticDupRemoved: number
  clustersFound: number
  candidatesCreated: number
  errors: number
  durationMs: number
}

interface SourceItemRow {
  id: string
  source: string
  title: string
  content: string
  url: string | null
  author_name: string | null
  like_count: number
  comment_count: number
  collected_at: string
  metadata: Record<string, unknown>
  content_hash: string
}

interface ClusteredGroup {
  clusterId: string
  clusterLabel: string
  items: SourceItemRow[]
}

/** Step 1: Exact dedup by MD5 hash — remove duplicate content within source_items */
async function dedupExact(): Promise<{ kept: SourceItemRow[]; removed: number }> {
  const { rows: all } = await pool.query<SourceItemRow>(
    `SELECT *, metadata->>'category' AS category FROM source_items
     WHERE id NOT IN (SELECT UNNEST(source_ids) FROM candidate_questions WHERE status != 'dismissed')
     ORDER BY collected_at DESC`
  )

  const seen = new Set<string>()
  const kept: SourceItemRow[] = []
  let removed = 0

  for (const item of all) {
    if (seen.has(item.content_hash)) {
      removed++
      continue
    }
    seen.add(item.content_hash)
    kept.push(item)
  }

  console.log(`[Distiller] Exact dedup: ${all.length} → ${kept.length} (${removed} removed)`)
  return { kept, removed }
}

/** Step 2: Semantic dedup — remove items with cosine similarity ≥ 0.85 to any existing */
async function dedupSemantic(items: SourceItemRow[]): Promise<{ kept: SourceItemRow[]; removed: number }> {
  if (items.length <= 1) return { kept: items, removed: 0 }

  const llm = getLLMProvider()
  const kept: SourceItemRow[] = []
  const embeddings = new Map<string, number[]>()
  let removed = 0

  // Get embeddings for all items
  for (const item of items) {
    try {
      const emb = await llm.embed(item.content.slice(0, 2000))
      embeddings.set(item.id, emb)
    } catch {
      // If embedding fails, keep the item (fail-open for sparse content)
      embeddings.set(item.id, [])
    }
  }

  // Check each item against kept items
  for (const item of items) {
    const emb = embeddings.get(item.id)
    if (!emb || emb.length === 0) {
      kept.push(item)
      continue
    }

    let isDuplicate = false
    for (const k of kept) {
      const kEmb = embeddings.get(k.id)
      if (!kEmb || kEmb.length === 0) continue

      const similarity = cosineSimilarity(emb, kEmb)
      if (similarity >= 0.85) {
        isDuplicate = true
        removed++
        break
      }
    }

    if (!isDuplicate) {
      kept.push(item)
    }
  }

  console.log(`[Distiller] Semantic dedup: ${items.length} → ${kept.length} (${removed} removed)`)
  return { kept, removed }
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB)
  return denom === 0 ? 0 : dot / denom
}

/** Step 3: AI clustering — group items by topic, return clusters with labels */
async function clusterItems(items: SourceItemRow[]): Promise<ClusteredGroup[]> {
  if (items.length === 0) return []
  if (items.length < 3) {
    return [{
      clusterId: 'ungrouped',
      clusterLabel: '其他问题',
      items,
    }]
  }

  const llm = getLLMProvider()

  // Build a compact representation: title list for the LLM
  const titles = items.map((item, i) => `${i + 1}. ${item.title.slice(0, 150)}`).join('\n')

  const prompt = `你是一位教育内容分析专家。以下是从多个平台采集的学生相关问题列表。

请将这些题目按学科/主题聚为 5-8 个类别（如"高中数学"、"大学物理"、"考研英语"、"编程入门"等）。

对每个类别，输出：
1. 一个英文 ID（如 "high_school_math"）
2. 一个中文标签（如 "高中数学"）
3. 该类别的题目编号（从上面列表中的编号）

用 JSON 格式输出：
{
  "clusters": [
    { "id": "high_school_math", "label": "高中数学", "itemIndexes": [1, 5, 12] },
    ...
  ]
}

只输出 JSON，不要包含其他文字。`

  try {
    const resp = await llm.chat([
      { role: 'system', content: '你是教育内容分析专家。只输出 JSON，不要包含其他文字。' },
      { role: 'user', content: `题目列表：\n${titles}\n\n${prompt}` },
    ], { temperature: 0.3, maxTokens: 2048 })

    const jsonStr = resp.content
      .replace(/```json\s*/g, '')
      .replace(/```\s*/g, '')
      .trim()
    const parsed = JSON.parse(jsonStr)

    const clusters: ClusteredGroup[] = []
    const assigned = new Set<number>()

    for (const c of parsed.clusters || []) {
      const clusterItems = (c.itemIndexes || [])
        .map((idx: number) => items[idx - 1])
        .filter(Boolean)
      clusterItems.forEach((_: SourceItemRow, idx: number) => assigned.add((c.itemIndexes || [])[idx]))
      clusters.push({
        clusterId: c.id || `cluster_${clusters.length}`,
        clusterLabel: c.label || c.id || '未分类',
        items: clusterItems,
      })
    }

    // Ungrouped items
    const ungrouped = items.filter((_, i) => !assigned.has(i + 1))
    if (ungrouped.length > 0) {
      clusters.push({
        clusterId: 'ungrouped',
        clusterLabel: '其他问题',
        items: ungrouped,
      })
    }

    console.log(`[Distiller] AI clustering: ${clusters.length} clusters found`)
    return clusters
  } catch (err) {
    console.error('[Distiller] AI clustering failed:', (err as Error).message)
    // Fallback: single cluster
    return [{
      clusterId: 'ungrouped',
      clusterLabel: '未分类',
      items,
    }]
  }
}

/** Step 4: Hotness scoring — composite score 0-100 */
function scoreHotness(items: SourceItemRow[]): {
  frequencyScore: number  // 0-40
  engagementScore: number // 0-25
  relevanceScore: number  // 0-20
  freshnessScore: number  // 0-15
  total: number           // 0-100
} {
  // Frequency: based on how many source_items contribute (normalize to 0-40)
  const freqRaw = Math.min(items.length, 20)
  const frequencyScore = Math.round((freqRaw / 20) * 40)

  // Engagement: sum of like_count + comment_count, normalize to 0-25
  const totalEngagement = items.reduce((sum, i) => sum + (i.like_count || 0) + (i.comment_count || 0), 0)
  const engagementScore = Math.round(Math.min(totalEngagement / 100, 1) * 25)

  // Freshness: time decay (newer = higher), 0-15
  const now = Date.now()
  const ages = items.map(i => now - new Date(i.collected_at).getTime())
  const avgAgeDays = ages.length > 0 ? ages.reduce((s, a) => s + a, 0) / ages.length / 86400000 : 30
  const freshnessScore = Math.round(Math.max(0, 15 - (avgAgeDays / 30) * 15))

  // Relevance: estimated from content length (longer = more likely to be a real question)
  const avgLength = items.reduce((s, i) => s + i.content.length, 0) / Math.max(items.length, 1)
  const relevanceScore = Math.round(Math.min(avgLength / 500, 1) * 20)

  return {
    frequencyScore,
    engagementScore,
    relevanceScore,
    freshnessScore,
    total: frequencyScore + engagementScore + relevanceScore + freshnessScore,
  }
}

/** Generate a representative question from a cluster */
async function generateQuestion(cluster: ClusteredGroup): Promise<string> {
  if (cluster.items.length === 1) {
    return cluster.items[0].title
  }

  const llm = getLLMProvider()
  const titles = cluster.items.map(i => i.title).join('\n---\n')

  try {
    const resp = await llm.chat([
      { role: 'system', content: '你是一位教育内容编辑。请根据以下相关标题列表，提炼出一个最有代表性的学生问题。问题应该简洁、清晰，适合作为专栏文章的原始问题。直接输出问题文本，不附带其他内容。' },
      { role: 'user', content: `相关标题：\n${titles}\n\n请提炼一个代表性的学生问题：` },
    ], { temperature: 0.3, maxTokens: 200 })

    return resp.content.trim().replace(/^["']|["']$/g, '')
  } catch {
    return cluster.items[0].title
  }
}

/** Main entry: run full distillation pipeline */
export async function runDistillation(): Promise<DistillerStats> {
  const start = Date.now()
  const stats: DistillerStats = {
    totalSourceItems: 0, exactDupRemoved: 0, semanticDupRemoved: 0,
    clustersFound: 0, candidatesCreated: 0, errors: 0, durationMs: 0,
  }

  try {
    // Step 1: Exact dedup
    const { kept: afterExact, removed: exactRemoved } = await dedupExact()
    stats.totalSourceItems = afterExact.length + exactRemoved
    stats.exactDupRemoved = exactRemoved

    // Step 2: Semantic dedup
    const { kept: afterSemantic, removed: semanticRemoved } = await dedupSemantic(afterExact)
    stats.semanticDupRemoved = semanticRemoved

    // Step 3: AI clustering
    const clusters = await clusterItems(afterSemantic)
    stats.clustersFound = clusters.length

    // Step 4: Score + Insert candidates
    for (const cluster of clusters) {
      try {
        const score = scoreHotness(cluster.items)
        const question = await generateQuestion(cluster)

        const sourceIds = cluster.items.map(i => i.id)

        await pool.query(
          `INSERT INTO candidate_questions (question, cluster_id, cluster_label, hot_score,
            frequency_score, engagement_score, relevance_score, freshness_score,
            source_count, source_ids, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
           ON CONFLICT DO NOTHING`,
          [
            question,
            cluster.clusterId,
            cluster.clusterLabel,
            score.total,
            score.frequencyScore,
            score.engagementScore,
            score.relevanceScore,
            score.freshnessScore,
            cluster.items.length,
            sourceIds,
          ]
        )
        stats.candidatesCreated++
      } catch (err) {
        stats.errors++
        console.error(`[Distiller] Error creating candidate for cluster "${cluster.clusterLabel}":`, (err as Error).message)
      }
    }

    console.log(`[Distiller] Complete: ${stats.candidatesCreated} candidates from ${stats.clustersFound} clusters`)
  } catch (err) {
    stats.errors++
    console.error('[Distiller] Pipeline error:', (err as Error).message)
  }

  stats.durationMs = Date.now() - start
  return stats
}
