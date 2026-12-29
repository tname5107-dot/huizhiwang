// AI-powered figure enrichment — takes raw source texts and uses LLM to generate
// rich structured profile data: bio, fields, quotes, systemPrompt, searchKeywords
import { pool } from '../../db/pool.js'
import { getLLMProvider } from '../ai/llmProvider/factory.js'

interface EnrichmentResult {
  bio: string
  fields: string[]
  quotes: string[]
  systemPrompt: string
  searchKeywords: string[]
}

const ENRICH_PROMPT = `你是一位学术研究助手，负责为历史名人建立完整的数字档案。请根据提供的资料，分析该人物并输出JSON格式的档案。

请从以下维度进行分析：
1. **bio（生平简介）**：用500-1000字概括该人物的主要成就、贡献和历史地位。语言要优美流畅，像人物传记。
2. **fields（研究领域）**：分析该人物的主要学术/思想领域，选择最贴切的2-5个标签。尽可能选用以下标准标签：数学、物理学、天文学、哲学、心理学、政治、军事、文学、艺术、音乐、化学、生物、地理、历史、经济学、法学、医学、工程、计算机科学、社会学。
3. **quotes（名言）**：从资料中提取或根据其思想总结2-5条代表性名言或观点。必须在历史上与其相关。
4. **systemPrompt（AI角色提示词）**：用100-200字描述该人物在AI对话中应如何表现，包括语言风格、时代背景、性格特征、知识范围等。
5. **searchKeywords（搜索关键词）**：列出5-10个与该人物相关的搜索关键词，包括本名、别名、外文名、代表作、核心概念等。

===输出格式===
请严格输出以下JSON格式（不要包含其他内容）：
{
  "bio": "...",
  "fields": ["领域1", "领域2"],
  "quotes": ["名言1", "名言2"],
  "systemPrompt": "...",
  "searchKeywords": ["关键词1", "关键词2"]
}`

// Fallback prompt when no sources are available — relies on LLM's training knowledge
const NO_SOURCES_PROMPT = `你是一位学术研究助手，负责为历史名人建立完整的数字档案。当前没有收集到该人物的相关资料，但请根据你的训练知识来创建档案。

重要提示：你很可能在训练数据中见过这位历史人物。请尽力回忆并输出准确的档案信息。如果你不确定某些细节，请基于该人物所处的时代背景合理推断。

请从以下维度进行分析：
1. **bio（生平简介）**：用500-1000字概括该人物的主要成就、贡献和历史地位。
2. **fields（研究领域）**：选择最贴切的2-5个标准标签。
3. **quotes（名言）**：提取或总结2-5条该人物最具代表性的名言或核心观点。
4. **systemPrompt（AI角色提示词）**：100-200字描述AI应如何模仿该人物。
5. **searchKeywords（搜索关键词）**：5-10个相关关键词。

===输出格式===
请严格输出以下JSON格式（不要包含其他内容）：
{
  "bio": "...",
  "fields": ["领域1", "领域2"],
  "quotes": ["名言1", "名言2"],
  "systemPrompt": "...",
  "searchKeywords": ["关键词1", "关键词2"]
}`

/**
 * Enrich a figure using AI analysis of all its source texts.
 * Falls back to LLM training knowledge when no sources are available.
 * Returns the enrichment result, and updates the figure in the database.
 */
export async function enrichFigure(figureId: string): Promise<EnrichmentResult | null> {
  // 1. Load figure
  const { rows: [figure] } = await pool.query(
    `SELECT id, name, name_en AS "nameEn", bio FROM figures WHERE id = $1`,
    [figureId]
  )
  if (!figure) {
    console.error(`[enricher] Figure ${figureId} not found`)
    return null
  }

  // 2. Load all source texts
  const { rows: sources } = await pool.query(
    `SELECT id, source_type AS "sourceType", title, raw_text AS "rawText"
     FROM figure_sources WHERE figure_id = $1
     ORDER BY weight DESC`,
    [figureId]
  )

  const hasSources = sources.length > 0
  if (!hasSources) {
    console.log(`[enricher] Figure ${figure.name} has no sources — using LLM training knowledge`)
  }

  // 3. Build analysis context
  const prompt = hasSources ? ENRICH_PROMPT : NO_SOURCES_PROMPT
  const contextParts: string[] = [
    `# 人物：${figure.name}${figure.nameEn ? ` (${figure.nameEn})` : ''}`,
  ]
  if (figure.bio) {
    contextParts.push(`\n## 现有简介\n${figure.bio}`)
  }

  if (hasSources) {
    contextParts.push(`\n## 收集到的资料 (共${sources.length}份)\n`)
    for (const src of sources) {
      const text = src.rawText || ''
      const truncated = text.length > 3000 ? text.slice(0, 3000) + '\n...(已截断)' : text
      contextParts.push(
        `### [${src.sourceType}] ${src.title || '未命名资料'}\n${truncated}\n`
      )
    }
  } else {
    contextParts.push(`\n## 提示\n请根据你的训练知识，为这位历史人物创建完整的数字档案。务必准确、翔实。`)
  }

  const context = contextParts.join('\n')

  // 4. Call LLM for analysis
  const sourceDesc = hasSources ? `${sources.length} sources, ~${context.length} chars` : 'no sources, LLM knowledge only'
  console.log(`[enricher] Analyzing ${figure.name} (${sourceDesc})...`)

  const llm = getLLMProvider()
  let result: EnrichmentResult

  try {
    const messages = [
      { role: 'system' as const, content: prompt },
      { role: 'user' as const, content: `请分析以下人物的资料并输出JSON档案：\n\n${context}` },
    ]
    const response = await llm.chat(messages, { temperature: 0.3, maxTokens: 2048 })

    // Parse JSON from response (handle markdown code blocks)
    let jsonStr = response.content.trim()
    // Remove markdown code fences if present
    jsonStr = jsonStr.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '')

    try {
      result = JSON.parse(jsonStr) as EnrichmentResult
    } catch {
      // Try to extract JSON object from the response using regex
      const jsonMatch = jsonStr.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]) as EnrichmentResult
      } else {
        console.error('[enricher] Failed to parse LLM response as JSON:', jsonStr.slice(0, 500))
        return null
      }
    }

    // Validate result
    if (!result.bio || !Array.isArray(result.fields)) {
      console.error('[enricher] Invalid enrichment result structure')
      return null
    }
  } catch (err) {
    console.error('[enricher] LLM call failed:', err)
    return null
  }

  // 5. Update figure in database
  try {
    await pool.query(
      `UPDATE figures SET
        bio = $1,
        fields = $2::jsonb,
        quotes = $3::jsonb,
        system_prompt = $4,
        search_keywords = $5::jsonb,
        updated_at = NOW()
       WHERE id = $6`,
      [
        result.bio,
        JSON.stringify(result.fields),
        JSON.stringify(result.quotes),
        result.systemPrompt,
        JSON.stringify(result.searchKeywords),
        figureId,
      ]
    )
    console.log(`[enricher] Successfully enriched figure: ${figure.name}`)
  } catch (err) {
    console.error('[enricher] Failed to update figure after enrichment:', err)
    return null
  }

  return result
}
