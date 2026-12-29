// Column V2 — Workstation client (Plan C: bidirectional collaboration)
// Routes article generation to the zhuanqian workstation (FastAPI on :8080)
// Falls back to local pipeline if workstation is unreachable or not configured

import type { PipelineInput, PipelineOutput, PipelineStage } from './pipeline.js'

const DEFAULT_WORKSTATION_URL = 'http://127.0.0.1:8080'

export interface WorkstationGenerateRequest {
  question: string
  style?: 'column' | 'tutorial' | 'qa'
  admin_note?: string
}

export interface WorkstationGenerateResponse {
  title: string
  content: string
  outline: {
    title: string
    chapters: Array<{ heading: string; keyPoints: string[] }>
  }
  tags?: string[]
  slop_score: {
    score: number
    level: 'safe' | 'suspect' | 'ai-like'
    hits: Array<{ pattern: string; match: string; position: number }>
  }
  error?: string
}

/**
 * Call the workstation /api/content/edu-generate endpoint.
 * Returns null if workstation is not configured or unreachable.
 */
export async function callWorkstationGenerate(
  input: PipelineInput,
): Promise<PipelineOutput | null> {
  const baseUrl = process.env.WORKSTATION_URL || DEFAULT_WORKSTATION_URL

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 180_000) // 3 min timeout

    const resp = await fetch(`${baseUrl}/api/content/edu-generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: input.question,
        style: 'column',
        admin_note: input.adminNote || '',
      } as WorkstationGenerateRequest),
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!resp.ok) {
      const errBody = await resp.text()
      console.error(`[WorkstationClient] HTTP ${resp.status}: ${errBody}`)
      return null
    }

    const data: WorkstationGenerateResponse = await resp.json()

    if (data.error) {
      console.error(`[WorkstationClient] API error: ${data.error}`)
      return null
    }

    // Map workstation response to PipelineOutput
    const stages: PipelineStage[] = [
      { stage: 1, name: '深度搜索', status: 'skipped', output: '由工作站完成' },
      { stage: 2, name: '提纲生成', status: 'done', output: JSON.stringify(data.outline) },
      { stage: 3, name: '正文撰写', status: 'done', output: data.content.slice(0, 500) + '…' },
      { stage: 4, name: '润色打磨', status: 'done', output: '由工作站完成' },
      {
        stage: 5,
        name: '去 AI 味',
        status: 'done',
        output: data.slop_score
          ? `AI 味指数 ${data.slop_score.score}/100 (${data.slop_score.level})`
          : '由工作站完成',
      },
    ]

    return {
      title: data.title,
      content: data.content,
      outline: data.outline,
      researchMaterial: '',
      stages,
      slopScore: data.slop_score
        ? {
            score: data.slop_score.score,
            level: data.slop_score.level,
            hits: (data.slop_score.hits || []).map(h => ({
              pattern: h.pattern,
              match: h.match,
              position: h.position,
            })),
            suggestions: [],
          }
        : null,
    }
  } catch (err: any) {
    if (err.name === 'AbortError') {
      console.error('[WorkstationClient] Request timed out (180s)')
    } else if (err.code === 'ECONNREFUSED') {
      console.error('[WorkstationClient] Workstation not running on', baseUrl)
    } else {
      console.error('[WorkstationClient] Unexpected error:', err.message)
    }
    return null
  }
}

/**
 * Check if workstation is reachable and ready.
 */
export async function isWorkstationAvailable(): Promise<boolean> {
  const baseUrl = process.env.WORKSTATION_URL || DEFAULT_WORKSTATION_URL
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5_000)
    const resp = await fetch(`${baseUrl}/api/dashboard`, { signal: controller.signal })
    clearTimeout(timeout)
    return resp.ok
  } catch {
    return false
  }
}
