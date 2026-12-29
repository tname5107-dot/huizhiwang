// writingService.ts — AI 写作助手服务
// 提供：润色、排版、提纲生成、引用生成
import { getLLMProvider } from './llmProvider/factory.js'
import { parseStructure } from './structureParser.js'

// ── 润色 ──

const POLISH_SYSTEM = `你是一位资深文字编辑，专门打磨文章使其更流畅、更专业。

【润色原则】
1. 修正语法错误和不通顺的表达
2. 优化用词，使表达更精准
3. 保持原文的语气风格和内容结构
4. 不要改变原文的事实信息和核心观点
5. 不要添加原文没有的内容
6. 只输出润色后的文本，不要加任何解释或说明`

const STYLE_PROFILES: Record<string, string> = {
  academic: '请使用学术风格：严谨、客观、逻辑清晰，使用专业术语，避免口语化表达。',
  casual: '请使用轻松随意的风格：像朋友聊天一样自然，使用口语化表达，可以适当加入个人语气。',
  concise: '请使用简洁风格：删减冗余表达，每句话都直击要点，但保留所有关键信息。',
}

export interface PolishInput {
  text: string
  style?: 'academic' | 'casual' | 'concise'
}

export interface PolishChange {
  type: 'grammar' | 'wording' | 'structure'
  original: string
  suggestion: string
  reason: string
}

export interface PolishOutput {
  polished: string
  changes: PolishChange[]
}

export async function polish(input: PolishInput): Promise<PolishOutput> {
  const llm = getLLMProvider()
  const styleHint = input.style ? STYLE_PROFILES[input.style] || '' : ''

  const userPrompt = `${styleHint ? styleHint + '\n\n' : ''}请润色以下文本：\n\n${input.text}`

  const resp = await llm.chat([
    { role: 'system', content: POLISH_SYSTEM },
    { role: 'user', content: userPrompt },
  ], { temperature: 0.4, maxTokens: 4096 })

  // Try to extract changes — if LLM added explanations, parse them out
  const changes = extractChanges(resp.content, input.text)

  return {
    polished: resp.content,
    changes,
  }
}

/** Simple change extraction: compare original vs polished for notable differences */
function extractChanges(polished: string, original: string): PolishChange[] {
  // For now, return empty — the client sees the diff visually
  // Future: use a proper diff algorithm
  if (polished === original) return []

  const changes: PolishChange[] = []
  // Detect if text was substantially rewritten
  if (polished.length !== original.length) {
    changes.push({
      type: 'wording',
      original: `原文 ${original.length} 字符`,
      suggestion: `润色后 ${polished.length} 字符`,
      reason: '文本经过优化调整',
    })
  }
  return changes
}

// ── 排版（Markdown 结构化）──

const FORMAT_SYSTEM = `你是一位排版专家，专门将纯文本或混乱格式的内容整理成清晰的 Markdown 格式。

【排版规则】
1. 识别文章主题，添加合适的 # 一级标题
2. 根据内容逻辑划分章节，使用 ## 和 ### 标题
3. 列表内容使用 - 无序列表或 1. 有序列表
4. 重要概念使用 **粗体** 强调
5. 引文或重要观点使用 > 引用块
6. 代码或公式使用 \`行内代码\` 或 \`\`\`代码块\`\`\`
7. 段落之间保留一个空行
8. 不要改变原文的任何事实信息
9. 只输出排版后的 Markdown，不要加任何解释`

export interface FormatInput {
  text: string
}

export interface FormatOutput {
  formatted: string
}

export async function format(input: FormatInput): Promise<FormatOutput> {
  const llm = getLLMProvider()

  const resp = await llm.chat([
    { role: 'system', content: FORMAT_SYSTEM },
    { role: 'user', content: `请将以下文本排版为结构清晰的 Markdown：\n\n${input.text}` },
  ], { temperature: 0.3, maxTokens: 4096 })

  return { formatted: resp.content }
}

// ── 提纲生成 ──

const OUTLINE_SYSTEM = `你是一位逻辑清晰的内容策划，擅长为文章构建结构化的提纲。

【提纲规则】
1. 根据主题生成合适的标题
2. 划分 3-6 个章节，每个章节有一个小标题
3. 每个章节下列出 2-4 个要点
4. 章节之间有逻辑递进关系
5. 输出严格的 JSON 格式，不要包含其他文字`

export interface OutlineInput {
  topic: string
  level?: 'beginner' | 'intermediate' | 'advanced'
}

export interface OutlineChapter {
  heading: string
  keyPoints: string[]
}

export interface OutlineOutput {
  title: string
  chapters: OutlineChapter[]
}

export async function generateOutline(input: OutlineInput): Promise<OutlineOutput> {
  const llm = getLLMProvider()
  const levelHint = input.level
    ? `\n难度级别：${input.level === 'beginner' ? '入门（面向零基础读者）' : input.level === 'advanced' ? '进阶（面向有基础的读者）' : '中级'}`
    : ''

  const resp = await llm.chat([
    { role: 'system', content: OUTLINE_SYSTEM },
    {
      role: 'user',
      content: `请为以下主题生成文章提纲（JSON 格式）：\n\n主题：${input.topic}${levelHint}\n\n输出格式：\n{"title": "文章标题", "chapters": [{"heading": "章节标题", "keyPoints": ["要点1", "要点2"]}]}`,
    },
  ], { temperature: 0.5, maxTokens: 1024 })

  // Parse JSON from response
  const jsonStr = resp.content
    .replace(/```json\s*/g, '')
    .replace(/```\s*/g, '')
    .trim()

  try {
    const outline = JSON.parse(jsonStr) as OutlineOutput
    if (!outline.title || !outline.chapters?.length) {
      throw new Error('提纲解析失败：缺少 title 或 chapters')
    }
    return outline
  } catch (err: any) {
    console.error('Outline parse error:', err.message, 'Raw:', jsonStr.slice(0, 200))
    // Fallback: return simple outline from the raw text
    return {
      title: input.topic,
      chapters: [{ heading: '正文', keyPoints: ['请根据主题展开'] }],
    }
  }
}

// ── 引用生成 ──

const CITATION_SYSTEM = `你是一位学术引用专家，擅长为文本内容匹配合适的知识来源引用。

【引用规则】
1. 分析文本中涉及的知识点，列出可能需要引用的来源
2. 每个引用包含：知识点名称、建议查找的来源类型（书籍/论文/网站）、搜索关键词
3. 引用格式：作者. (年份). 标题. 来源.
4. 如果文本内容无法确定具体来源，给出建议的搜索方向
5. 输出 JSON 数组格式`

export interface CitationItem {
  topic: string
  suggestedSource: string
  searchKeyword: string
  format: string
}

export interface CitationsOutput {
  citations: CitationItem[]
}

export async function generateCitations(text: string): Promise<CitationsOutput> {
  const llm = getLLMProvider()

  const resp = await llm.chat([
    { role: 'system', content: CITATION_SYSTEM },
    {
      role: 'user',
      content: `请为以下文本中涉及的知识点生成引用建议（JSON 数组格式）：\n\n${text}\n\n输出格式：\n[{"topic": "知识点", "suggestedSource": "建议来源类型", "searchKeyword": "搜索关键词", "format": "标准引用格式"}]`,
    },
  ], { temperature: 0.3, maxTokens: 1024 })

  const jsonStr = resp.content
    .replace(/```json\s*/g, '')
    .replace(/```\s*/g, '')
    .trim()

  try {
    const citations = JSON.parse(jsonStr) as CitationItem[]
    return { citations: Array.isArray(citations) ? citations : [] }
  } catch {
    console.error('Citation parse error, raw:', jsonStr.slice(0, 200))
    return { citations: [] }
  }
}

// ── 综合：分析文本结构 ──

export interface StructureInfo {
  hasHeadings: boolean
  headingCount: number
  topHeadings: string[]
  estimatedReadTime: number
}

export function analyzeStructure(text: string): StructureInfo {
  const chapters = parseStructure(text)
  const wordCount = text.replace(/\s/g, '').length
  return {
    hasHeadings: chapters.length > 0,
    headingCount: chapters.length,
    topHeadings: chapters.filter(c => c.level === 2).map(c => c.heading),
    estimatedReadTime: Math.max(1, Math.ceil(wordCount / 400)), // 400 chars/min for Chinese
  }
}
