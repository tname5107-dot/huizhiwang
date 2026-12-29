// Column pipeline — orchestrates the 5-stage article generation flow
// Stage 1: Deep Search → Stage 2: Outline → Stage 3: Section Writing → Stage 4: Polish → Stage 5: De-AI-ify
// Plan C: WORKSTATION_URL env var switches to remote workstation (content factory)
import { getLLMProvider } from '../ai/llmProvider/factory.js'
import {
  DEEP_SEARCH_SYSTEM, deepSearchPrompt,
  OUTLINE_SYSTEM, outlinePrompt,
  SECTION_SYSTEM, sectionPrompt,
  POLISH_SYSTEM, polishPrompt,
} from './prompts.js'
import { getSlopScore, buildDeSlopPrompt, type SlopScore } from './antiSlop.js'
import { callWorkstationGenerate } from './workstationClient.js'

export interface PipelineInput {
  question: string
  /** Optional admin-provided context or requirements */
  adminNote?: string
}

export interface ChapterOutline {
  heading: string
  keyPoints: string[]
}

export interface Outline {
  title: string
  chapters: ChapterOutline[]
}

export interface PipelineStage {
  stage: number
  name: string
  status: 'pending' | 'running' | 'done' | 'error' | 'skipped'
  output?: string
  error?: string
}

export interface PipelineOutput {
  title: string
  content: string
  outline: Outline
  researchMaterial: string
  stages: PipelineStage[]
  /** Anti-AI-slop audit result */
  slopScore: SlopScore | null
}

/** Progress callback: fires after each stage completes */
export type ProgressCallback = (stages: PipelineStage[]) => void

/** Slop score threshold: if score exceeds this, a de-AI-ify pass (Stage 5) is triggered */
const SLOP_THRESHOLD = 25

/**
 * Run the full 5-stage column article generation pipeline.
 * Stages 1-4 produce the article, Stage 5 (conditional) de-AI-ifies it.
 */
export async function runColumnPipeline(
  input: PipelineInput,
  onProgress?: ProgressCallback,
): Promise<PipelineOutput> {
  const llm = getLLMProvider()
  const stages: PipelineStage[] = [
    { stage: 1, name: '深度搜索', status: 'pending' },
    { stage: 2, name: '提纲生成', status: 'pending' },
    { stage: 3, name: '正文撰写', status: 'pending' },
    { stage: 4, name: '润色打磨', status: 'pending' },
    { stage: 5, name: '去 AI 味', status: 'pending' },
  ]

  const updateStage = (i: number, update: Partial<PipelineStage>) => {
    stages[i] = { ...stages[i], ...update }
    onProgress?.(stages)
  }

  // ── Stage 1: Deep Search ──
  updateStage(0, { status: 'running' })
  let researchMaterial: string
  try {
    const researchResp = await llm.chat([
      { role: 'system', content: DEEP_SEARCH_SYSTEM },
      { role: 'user', content: deepSearchPrompt(input.question) },
    ], { temperature: 0.3, maxTokens: 2048 })
    researchMaterial = researchResp.content
    updateStage(0, { status: 'done', output: researchMaterial })
  } catch (err: any) {
    updateStage(0, { status: 'error', error: err.message })
    throw new Error(`Stage 1 (深度搜索) 失败: ${err.message}`)
  }

  // ── Stage 2: Outline Generation ──
  updateStage(1, { status: 'running' })
  let outline: Outline
  try {
    const outlineResp = await llm.chat([
      { role: 'system', content: OUTLINE_SYSTEM },
      { role: 'user', content: outlinePrompt(input.question, researchMaterial) },
    ], { temperature: 0.3, maxTokens: 1024 })
    // Parse JSON from LLM response (handle markdown code blocks)
    const jsonStr = outlineResp.content
      .replace(/```json\s*/g, '')
      .replace(/```\s*/g, '')
      .trim()
    outline = JSON.parse(jsonStr) as Outline
    if (!outline.title || !outline.chapters?.length) {
      throw new Error('提纲解析失败：缺少 title 或 chapters')
    }
    updateStage(1, { status: 'done', output: JSON.stringify(outline) })
  } catch (err: any) {
    updateStage(1, { status: 'error', error: err.message })
    throw new Error(`Stage 2 (提纲生成) 失败: ${err.message}`)
  }

  // ── Stage 3: Section Writing (per chapter) ──
  updateStage(2, { status: 'running' })
  const sections: string[] = []
  try {
    for (let i = 0; i < outline.chapters.length; i++) {
      const ch = outline.chapters[i]
      const previousSections = sections.join('\n\n---\n\n')
      const isFirstChapter = i === 0

      const sectionResp = await llm.chat([
        { role: 'system', content: SECTION_SYSTEM },
        {
          role: 'user',
          content: sectionPrompt(
            input.question,
            ch.heading,
            ch.keyPoints,
            researchMaterial,
            previousSections,
            isFirstChapter,
          ),
        },
      ], { temperature: 0.7, maxTokens: 2048 })

      sections.push(`## ${ch.heading}\n\n${sectionResp.content}`)
    }
    updateStage(2, { status: 'done', output: sections.join('\n\n') })
  } catch (err: any) {
    updateStage(2, { status: 'error', error: err.message })
    throw new Error(`Stage 3 (正文撰写) 失败: ${err.message}`)
  }

  // Assemble raw draft before polish
  const rawDraft = `# ${outline.title}\n\n${sections.join('\n\n')}`

  // ── Stage 4: Polish ──
  updateStage(3, { status: 'running' })
  let finalContent: string
  try {
    const polishResp = await llm.chat([
      { role: 'system', content: POLISH_SYSTEM },
      { role: 'user', content: polishPrompt(rawDraft, input.question) },
    ], { temperature: 0.5, maxTokens: 4096 })
    finalContent = polishResp.content
    updateStage(3, { status: 'done', output: finalContent })
  } catch (err: any) {
    updateStage(3, { status: 'error', error: err.message })
    throw new Error(`Stage 4 (润色打磨) 失败: ${err.message}`)
  }

  // ── Stage 5: De-AI-ify (conditional: only if slop score exceeds threshold) ──
  let slopScore: SlopScore | null = null
  const initialSlop = getSlopScore(finalContent)

  if (initialSlop.score > SLOP_THRESHOLD) {
    updateStage(4, { status: 'running', output: `AI 味指数 ${initialSlop.score}/100，触发去 AI 味打磨…` })
    try {
      const deSlopPrompt = buildDeSlopPrompt(finalContent, initialSlop)
      const deSlopResp = await llm.chat([
        {
          role: 'system',
          content: '你是去 AI 味编辑。你的唯一任务是把 AI 生成的文字改写成像真人写的。保留所有知识点，只改表达方式。',
        },
        { role: 'user', content: deSlopPrompt },
      ], { temperature: 0.6, maxTokens: 4096 })
      finalContent = deSlopResp.content

      // Re-audit after de-AI-ify
      slopScore = getSlopScore(finalContent)
      updateStage(4, {
        status: 'done',
        output: `去 AI 味完成：${initialSlop.score} → ${slopScore.score}/100`,
      })
    } catch (err: any) {
      updateStage(4, { status: 'error', error: err.message })
      // Don't throw — use the polished version as fallback
      slopScore = initialSlop
      console.error('Stage 5 (去 AI 味) 失败，使用润色版作为回退:', err.message)
    }
  } else {
    slopScore = initialSlop
    updateStage(4, {
      status: 'skipped',
      output: `AI 味指数 ${initialSlop.score}/100，已达标，无需额外处理`,
    })
  }

  return {
    title: outline.title,
    content: finalContent,
    outline,
    researchMaterial,
    stages,
    slopScore,
  }
}

/**
 * Smart pipeline: tries workstation first (Plan C), falls back to local pipeline.
 *
 * Set WORKSTATION_URL env var to enable workstation mode.
 * If the workstation is unreachable or returns an error, the local 5-stage
 * pipeline takes over automatically.
 */
export async function runColumnPipelineSmart(
  input: PipelineInput,
  onProgress?: ProgressCallback,
): Promise<PipelineOutput> {
  const workstationUrl = process.env.WORKSTATION_URL

  if (workstationUrl) {
    console.log(`[Pipeline] WORKSTATION_URL set (${workstationUrl}), trying workstation…`)
    const result = await callWorkstationGenerate(input)
    if (result) {
      console.log(`[Pipeline] Workstation success: "${result.title}"`)
      return result
    }
    console.log('[Pipeline] Workstation unavailable, falling back to local pipeline')
  }

  return runColumnPipeline(input, onProgress)
}
