// server/src/services/agent/recommendationService.ts — 混合推荐引擎
import { pool } from '../../db/pool.js'
import type { Recommendation, UserProfile, ContentRow } from '../../types/agent.js'

/** 为用户生成推荐列表 */
export async function getRecommendations(
  userId: string,
  limit: number = 10,
  module?: string
): Promise<Recommendation[]> {
  // 1. 取用户画像
  const { rows: [profile] } = await pool.query(
    `SELECT interest_tags AS "interestTags", knowledge_gaps AS "knowledgeGaps",
            preferred_subjects AS "preferredSubjects", activity_level AS "activityLevel"
     FROM user_profiles WHERE user_id = $1`,
    [userId]
  )

  // 2. 取用户 top 5 重要记忆 → avg embedding → pgvector 搜索
  const { rows: memories } = await pool.query(
    `SELECT embedding FROM user_memories
     WHERE user_id = $1 AND embedding IS NOT NULL
     ORDER BY importance DESC LIMIT 5`,
    [userId]
  )

  let contentRows: ContentRow[] = []

  if (memories.length > 0) {
    // 向量搜索路径
    const embeddings = memories.map((m: { embedding: number[] }) => {
      const embStr = typeof m.embedding === 'string' ? m.embedding : `[${(m.embedding as unknown as number[]).join(',')}]`
      return embStr
    })

    // Build avg embedding in SQL
    const embList = embeddings.map((e: string) => `'${e}'::vector`).join(',')
    const moduleFilter = module
      ? `AND c.content_type = '${module}'`
      : ''

    const { rows: vectorResults } = await pool.query(
      `SELECT DISTINCT c.id, c.title, c.body, c.summary, c.content_type, c.tags, c.extra, c.hotness, c.created_at, c.published_at
       FROM knowledge_chunks kc
       JOIN contents c ON c.id = kc.content_id
       WHERE c.status = 'published'
         AND kc.embedding IS NOT NULL
         ${moduleFilter}
       ORDER BY kc.embedding <=> (SELECT AVG(e) FROM (SELECT unnest(ARRAY[${embList}]) AS e) sub)::vector
       LIMIT 50`,
    )
    contentRows = vectorResults
  } else {
    // 冷启动：热度兜底
    const moduleFilter = module ? `AND c.content_type = '${module}'` : ''
    const { rows: hotResults } = await pool.query(
      `SELECT c.id, c.title, c.body, c.summary, c.content_type, c.tags, c.extra, c.hotness, c.created_at, c.published_at
       FROM contents c
       WHERE c.status = 'published' ${moduleFilter}
       ORDER BY c.hotness DESC LIMIT $1`,
      [limit]
    )
    contentRows = hotResults
  }

  // 3. 计算混合得分 → 排序
  const tags = profile?.interestTags || []
  const gaps = profile?.knowledgeGaps || []

  const scored = contentRows.map((content: ContentRow) => {
    const contentTags: string[] = (content.tags as string[]) || []
    const tagOverlap = tags.length > 0
      ? contentTags.filter((t: string) => tags.includes(t)).length / Math.max(1, tags.length)
      : 0
    const gapFill = gaps.length > 0
      ? (content.title + (content.summary || '')).includes(gaps[0]) ? 1 : 0
      : 0
    const hotnessNorm = Math.min(1, (content.hotness || 0) / 100)

    // memoryMatch 由向量距离转换（1 / (1 + distance)）
    const score = 0.45 * 0.5 + 0.25 * tagOverlap + 0.20 * gapFill + 0.10 * hotnessNorm

    const reasonType: Recommendation['reasonType'] = tagOverlap > 0.3 ? 'tag'
      : gapFill > 0 ? 'gap'
      : 'hotness'

    const reasonLabels: Record<Recommendation['reasonType'], string> = {
      memory: '基于你的学习记录',
      tag: '与你感兴趣的话题相关',
      gap: '填补你的知识缺口',
      hotness: '热门内容推荐',
    }

    return {
      id: content.id,
      title: content.title,
      contentType: content.content_type,
      summary: (content.summary || content.body || '').slice(0, 200),
      reason: reasonLabels[reasonType],
      reasonType,
      score,
      tags: (content.tags as string[]) || [],
      createdAt: content.published_at || content.created_at,
    }
  })

  scored.sort((a: Recommendation, b: Recommendation) => b.score - a.score)
  return scored.slice(0, limit)
}

/** 新内容发布后匹配感兴趣的用户 */
export async function matchNewContent(
  contentId: string
): Promise<Array<{ userId: string; reason: string; score: number }>> {
  // 取新内容
  const { rows: [content] } = await pool.query(
    `SELECT id, title, tags, content_type, summary FROM contents WHERE id = $1`,
    [contentId]
  )
  if (!content) return []

  const contentTags: string[] = (content.tags as string[]) || []

  // 找有重叠兴趣标签的活跃用户
  const { rows: users } = await pool.query(
    `SELECT user_id, interest_tags
     FROM user_profiles
     WHERE last_active_at > NOW() - INTERVAL '7 days'
       AND interest_tags IS NOT NULL
       AND array_length(interest_tags, 1) > 0
     LIMIT 200`,
  )

  const matches: Array<{ userId: string; reason: string; score: number }> = []

  for (const u of users) {
    const userTags: string[] = u.interest_tags || []
    const overlap = contentTags.filter((t: string) => userTags.includes(t))
    if (overlap.length > 0) {
      matches.push({
        userId: u.user_id,
        reason: `标签匹配：${overlap.slice(0, 3).join('、')}`,
        score: overlap.length / Math.max(1, userTags.length),
      })
    }
  }

  matches.sort((a, b) => b.score - a.score)
  return matches.slice(0, 50)
}
