// learningPathService.ts — AI 学习路径规划服务
// 利用 knowledge_edges 知识图谱 + LLM 生成结构化学习路径
import { pool } from '../../db/pool.js'
import { getLLMProvider } from './llmProvider/factory.js'

export interface PathNode {
  id: string
  label: string
  type: 'concept' | 'skill' | 'resource'
  description: string
  contentIds: number[]
  estimatedMinutes: number
}

export interface PathEdge {
  source: string
  target: string
  relation: 'prerequisite' | 'related' | 'next'
}

export interface PathProgress {
  completedNodes: string[]
  currentNode: string | null
  startedAt?: string
  completedAt?: string
}

export interface LearningPath {
  id: string
  userId: string
  title: string
  topic: string
  description?: string
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  nodes: PathNode[]
  edges: PathEdge[]
  progress: PathProgress
  status: 'active' | 'completed' | 'archived'
  sourceContentIds: number[]
  createdAt: string
  updatedAt: string
}

const SYSTEM_PROMPT = `你是一个专业的学习路径规划师。你需要根据用户的学习目标和现有知识背景，生成结构化的学习路径。

输出格式必须是严格的 JSON：
{
  "title": "学习路径标题",
  "description": "简要描述该路径的目标和适用人群",
  "nodes": [
    {
      "id": "node_1",
      "label": "节点名称",
      "type": "concept|skill|resource",
      "description": "该节点的学习内容描述",
      "estimatedMinutes": 30
    }
  ],
  "edges": [
    {
      "source": "node_1",
      "target": "node_2",
      "relation": "prerequisite|related|next"
    }
  ]
}

规则：
1. 节点数控制在 5-15 个，形成有向无环图（DAG）
2. 从基础到进阶，prerequisite 边表示前置依赖
3. 每个节点需要有具体可操作的学习目标
4. 总学习时间应在 2-20 小时范围内
5. 考虑用户的知识缺口，优先填补薄弱环节`

/**
 * 查询与主题相关的 knowledge_edges 子图
 */
async function getRelevantGraph(topic: string, userId: string): Promise<{
  relatedContents: Array<{ id: number; title: string; contentType: string; summary: string }>
  edges: Array<{ sourceType: string; sourceId: string; targetType: string; targetId: string; edgeType: string; weight: number }>
  userGaps: string[]
  userInterests: string[]
}> {
  // 获取用户画像中的知识缺口和兴趣
  const { rows: [profile] } = await pool.query(
    `SELECT knowledge_gaps AS "knowledgeGaps", interest_tags AS "interestTags"
     FROM user_profiles WHERE user_id = $1`,
    [userId]
  )
  const userGaps: string[] = profile?.knowledgeGaps || []
  const userInterests: string[] = profile?.interestTags || []

  // 搜索与主题相关的内容
  const { rows: relatedContents } = await pool.query(
    `SELECT c.id, c.title, c.content_type AS "contentType", c.summary
     FROM contents c
     WHERE c.status = 'published'
       AND (c.title ILIKE $1 OR c.summary ILIKE $1 OR c.body ILIKE $1)
     ORDER BY c.hotness DESC
     LIMIT 20`,
    [`%${topic}%`]
  )

  // 查询知识边
  const contentIds = relatedContents.map((r: any) => r.id)
  let edges: any[] = []
  if (contentIds.length > 0) {
    const placeholders = contentIds.map((_: number, i: number) => `$${i + 1}`).join(',')
    const { rows: edgeRows } = await pool.query(
      `SELECT source_type AS "sourceType", source_id AS "sourceId",
              target_type AS "targetType", target_id AS "targetId",
              edge_type AS "edgeType", weight
       FROM knowledge_edges
       WHERE (source_type = 'content' AND source_id::integer IN (${placeholders}))
          OR (target_type = 'content' AND target_id::integer IN (${placeholders}))
       ORDER BY weight DESC
       LIMIT 50`,
      contentIds
    )
    edges = edgeRows
  }

  // 获取用户相关记忆
  const { rows: memories } = await pool.query(
    `SELECT content FROM user_memories
     WHERE user_id = $1
       AND (content ILIKE $2 OR $2 ILIKE '%' || content || '%')
     ORDER BY importance DESC
     LIMIT 10`,
    [userId, `%${topic}%`]
  )

  return {
    relatedContents: relatedContents.map((r: any) => ({
      id: r.id,
      title: r.title,
      contentType: r.contentType,
      summary: r.summary || '',
    })),
    edges,
    userGaps,
    userInterests,
  }
}

/**
 * 生成学习路径
 */
export async function generatePath(
  userId: string,
  topic: string,
  difficulty: 'beginner' | 'intermediate' | 'advanced' = 'intermediate'
): Promise<LearningPath> {
  // 1. 获取相关知识图谱
  const graph = await getRelevantGraph(topic, userId)

  // 2. 构建 LLM prompt
  const contextParts: string[] = []

  if (graph.userGaps.length > 0) {
    contextParts.push(`## 用户知识薄弱点\n${graph.userGaps.map(g => `- ${g}`).join('\n')}`)
  }
  if (graph.userInterests.length > 0) {
    contextParts.push(`## 用户兴趣标签\n${graph.userInterests.map(t => `- ${t}`).join('\n')}`)
  }
  if (graph.relatedContents.length > 0) {
    contextParts.push(
      `## 平台现有相关内容\n${graph.relatedContents.slice(0, 10).map(c =>
        `- [${c.contentType}] ${c.title}${c.summary ? `: ${c.summary.slice(0, 100)}` : ''}`
      ).join('\n')}`
    )
  }
  if (graph.edges.length > 0) {
    contextParts.push(
      `## 知识关联\n${graph.edges.slice(0, 15).map(e =>
        `- ${e.sourceType}/${e.sourceId} --[${e.edgeType}]--> ${e.targetType}/${e.targetId} (权重: ${e.weight})`
      ).join('\n')}`
    )
  }

  const userPrompt = contextParts.length > 0
    ? `请为以下主题生成一个${difficulty === 'beginner' ? '入门' : difficulty === 'advanced' ? '进阶' : '中级'}级别的学习路径：\n\n主题：${topic}\n\n${contextParts.join('\n\n')}`
    : `请为以下主题生成一个${difficulty === 'beginner' ? '入门' : difficulty === 'advanced' ? '进阶' : '中级'}级别的学习路径：\n\n主题：${topic}`

  // 3. 调用 LLM
  const llm = getLLMProvider()
  const response = await llm.chat(
    [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.7, maxTokens: 4096 }
  )

  // 4. 解析 LLM 输出
  let parsed: { title: string; description?: string; nodes: Array<{ id: string; label: string; type: string; description: string; estimatedMinutes: number }>; edges: Array<{ source: string; target: string; relation: string }> }
  try {
    // Try to extract JSON from the response
    const jsonMatch = response.content.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      parsed = JSON.parse(jsonMatch[0])
    } else {
      throw new Error('No JSON found in response')
    }
  } catch {
    throw new Error('AI 生成学习路径失败，请重试')
  }

  // 5. 匹配节点与平台内容
  const contentTitleMap = new Map<string, number>()
  for (const c of graph.relatedContents) {
    contentTitleMap.set(c.title, c.id)
  }

  const nodes: PathNode[] = parsed.nodes.map(node => ({
    id: node.id,
    label: node.label,
    type: (['concept', 'skill', 'resource'].includes(node.type) ? node.type : 'concept') as PathNode['type'],
    description: node.description,
    contentIds: graph.relatedContents
      .filter(c => {
        const nlabel = node.label.toLowerCase()
        const clabel = c.title.toLowerCase()
        return nlabel.includes(clabel) || clabel.includes(nlabel) ||
          node.description.toLowerCase().includes(clabel)
      })
      .slice(0, 3)
      .map(c => c.id),
    estimatedMinutes: Math.max(5, Math.min(480, node.estimatedMinutes || 30)),
  }))

  const edges: PathEdge[] = parsed.edges.map(edge => ({
    source: edge.source,
    target: edge.target,
    relation: (['prerequisite', 'related', 'next'].includes(edge.relation) ? edge.relation : 'next') as PathEdge['relation'],
  }))

  // 6. 持久化到数据库
  const sourceContentIds = [...new Set(nodes.flatMap(n => n.contentIds))]
  const { rows: [saved] } = await pool.query(
    `INSERT INTO learning_paths (user_id, title, topic, description, difficulty, nodes, edges, progress, source_content_ids)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9)
     RETURNING id, created_at AS "createdAt", updated_at AS "updatedAt"`,
    [
      userId,
      parsed.title,
      topic,
      parsed.description || '',
      difficulty,
      JSON.stringify(nodes),
      JSON.stringify(edges),
      JSON.stringify({ completedNodes: [], currentNode: nodes[0]?.id || null }),
      sourceContentIds,
    ]
  )

  return {
    id: saved.id,
    userId,
    title: parsed.title,
    topic,
    description: parsed.description,
    difficulty,
    nodes,
    edges,
    progress: { completedNodes: [], currentNode: nodes[0]?.id || null },
    status: 'active',
    sourceContentIds,
    createdAt: saved.createdAt,
    updatedAt: saved.updatedAt,
  }
}

/**
 * 获取单个学习路径
 */
export async function getPath(pathId: string, userId: string): Promise<LearningPath | null> {
  const { rows } = await pool.query(
    `SELECT id, user_id AS "userId", title, topic, description, difficulty,
            nodes, edges, progress, status, source_content_ids AS "sourceContentIds",
            created_at AS "createdAt", updated_at AS "updatedAt"
     FROM learning_paths
     WHERE id = $1 AND user_id = $2`,
    [pathId, userId]
  )
  if (rows.length === 0) return null
  return formatPathRow(rows[0])
}

/**
 * 获取用户的所有学习路径
 */
export async function listUserPaths(userId: string, status?: string): Promise<LearningPath[]> {
  let query = `SELECT id, user_id AS "userId", title, topic, description, difficulty,
                      nodes, edges, progress, status, source_content_ids AS "sourceContentIds",
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM learning_paths
               WHERE user_id = $1`
  const params: unknown[] = [userId]

  if (status) {
    query += ` AND status = $2`
    params.push(status)
  }

  query += ` ORDER BY updated_at DESC LIMIT 20`

  const { rows } = await pool.query(query, params)
  return rows.map(formatPathRow)
}

/**
 * 更新学习进度
 */
export async function updateProgress(
  pathId: string,
  userId: string,
  progress: PathProgress
): Promise<LearningPath | null> {
  // 更新进度
  const { rows } = await pool.query(
    `UPDATE learning_paths
     SET progress = $3::jsonb,
         status = CASE WHEN $4::boolean THEN 'completed' ELSE 'active' END,
         updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id AS "userId", title, topic, description, difficulty,
              nodes, edges, progress, status, source_content_ids AS "sourceContentIds",
              created_at AS "createdAt", updated_at AS "updatedAt"`,
    [pathId, userId, JSON.stringify(progress), progress.completedAt != null]
  )
  if (rows.length === 0) return null

  // 如果完成了节点，记录到 user_memories
  if (progress.completedNodes.length > 0) {
    try {
      const { rows: [path] } = await pool.query(
        `SELECT nodes FROM learning_paths WHERE id = $1`,
        [pathId]
      )
      if (path) {
        const nodes: PathNode[] = typeof path.nodes === 'string' ? JSON.parse(path.nodes) : path.nodes
        const lastCompleted = progress.completedNodes[progress.completedNodes.length - 1]
        const completedNode = nodes.find(n => n.id === lastCompleted)
        if (completedNode) {
          await pool.query(
            `INSERT INTO user_memories (user_id, content, source_type, memory_type, importance)
             VALUES ($1, $2, 'learning_path', 'topic', 0.7)`,
            [userId, `已学习：${completedNode.label} — ${completedNode.description}`]
          )
        }
      }
    } catch {
      // 非关键路径，静默失败
    }
  }

  return formatPathRow(rows[0])
}

/**
 * 删除学习路径
 */
export async function deletePath(pathId: string, userId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `DELETE FROM learning_paths WHERE id = $1 AND user_id = $2`,
    [pathId, userId]
  )
  return rowCount! > 0
}

/**
 * 归档学习路径
 */
export async function archivePath(pathId: string, userId: string): Promise<boolean> {
  const { rowCount } = await pool.query(
    `UPDATE learning_paths SET status = 'archived', updated_at = NOW()
     WHERE id = $1 AND user_id = $2 AND status = 'active'`,
    [pathId, userId]
  )
  return rowCount! > 0
}

// Helper: 格式化数据库行
function formatPathRow(row: any): LearningPath {
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    topic: row.topic,
    description: row.description,
    difficulty: row.difficulty,
    nodes: typeof row.nodes === 'string' ? JSON.parse(row.nodes) : row.nodes,
    edges: typeof row.edges === 'string' ? JSON.parse(row.edges) : row.edges,
    progress: typeof row.progress === 'string' ? JSON.parse(row.progress) : row.progress,
    status: row.status,
    sourceContentIds: row.sourceContentIds || [],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}
