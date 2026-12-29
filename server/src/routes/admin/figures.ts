// Admin figures routes — CRUD + crawl + enrich + index management for historical figures
import { Router } from 'express'
import { pool } from '../../db/pool.js'
import { indexFigureSource, reindexFigure } from '../../services/figures/indexer.js'
import { deleteFigureChunks } from '../../services/figures/vectorSearch.js'
import { createContent } from '../../services/contentService.js'
import { enrichFigure } from '../../services/figures/enricher.js'

// Fetch with timeout — prevents hanging on blocked hosts (e.g. zh.wikipedia.org in China)
async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const resp = await fetch(url, { signal: controller.signal })
    return resp
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      console.warn(`[fetch] Timeout fetching: ${url.slice(0, 80)}`)
    }
    return null
  } finally {
    clearTimeout(timer)
  }
}

export const figuresAdminRouter = Router()

// GET /api/admin/figures — List all figures (including drafts)
figuresAdminRouter.get('/', async (_req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT f.id, f.name, f.name_en AS "nameEn", f.era, f.fields, f.avatar,
              LEFT(f.bio, 100) AS bio, f.status,
              (SELECT COUNT(*) FROM figure_sources fs WHERE fs.figure_id = f.id)::int AS "sourceCount",
              (SELECT COUNT(*) FROM figure_chunks fc WHERE fc.figure_id = f.id)::int AS "chunkCount",
              f.created_at AS "createdAt", f.updated_at AS "updatedAt"
       FROM figures f
       ORDER BY f.created_at DESC`
    )
    res.json(rows)
  } catch (err) {
    console.error('GET /api/admin/figures error:', err)
    res.status(500).json({ error: '获取名人列表失败' })
  }
})

// GET /api/admin/figures/:id — Single figure (admin view, includes full data)
figuresAdminRouter.get('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { rows: [figure] } = await pool.query(
      `SELECT id, name, name_en AS "nameEn", era, fields, avatar, bio, quotes,
              system_prompt AS "systemPrompt", search_keywords AS "searchKeywords", status,
              created_at AS "createdAt", updated_at AS "updatedAt"
       FROM figures WHERE id = $1`,
      [id]
    )
    if (!figure) {
      res.status(404).json({ error: '名人不存在' })
      return
    }

    const { rows: sources } = await pool.query(
      `SELECT id, source_type AS "sourceType", title, url, weight, chunk_count AS "chunkCount",
              processed_at AS "processedAt", created_at AS "createdAt"
       FROM figure_sources WHERE figure_id = $1 ORDER BY weight DESC, created_at ASC`,
      [id]
    )

    res.json({ ...figure, sources })
  } catch (err) {
    console.error('GET /api/admin/figures/:id error:', err)
    res.status(500).json({ error: '获取名人详情失败' })
  }
})

// POST /api/admin/figures — Create a new figure. Auto-crawls Wikipedia + AI enrichment when only name provided.
figuresAdminRouter.post('/', async (req, res) => {
  try {
    const { name, name_en, era, fields, avatar, bio, quotes, system_prompt, search_keywords } = req.body

    if (!name?.trim()) {
      res.status(400).json({ error: '名字不能为空' })
      return
    }

    // Try Wikipedia auto-fill if minimal data provided (only name, no fields, no bio)
    let autoBio = bio || ''
    let autoNameEn = name_en || ''
    let autoEra = era || ''
    let autoFields = fields || []
    let autoQuotes = quotes || []
    const autoSystemPrompt = system_prompt || ''
    let didWikipediaFetch = false

    if (!bio && !fields?.length) {
      try {
        const wikiData = await fetchWikipediaSummary(name)
        if (wikiData) {
          autoBio = wikiData.bio || autoBio
          autoNameEn = name_en || wikiData.nameEn || ''
          autoEra = era || wikiData.era || ''
          didWikipediaFetch = true
        }
      } catch (wikiErr) {
        console.warn('Wikipedia auto-fill failed, using manual input:', wikiErr)
      }
    }

    const { rows: [figure] } = await pool.query(
      `INSERT INTO figures (name, name_en, era, fields, avatar, bio, quotes, system_prompt, search_keywords, status)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7::jsonb, $8, $9::jsonb, 'draft')
       RETURNING id, name, name_en AS "nameEn", era, fields, avatar, bio, quotes,
                 system_prompt AS "systemPrompt", search_keywords AS "searchKeywords", status,
                 created_at AS "createdAt", updated_at AS "updatedAt"`,
      [
        name.trim(), autoNameEn, autoEra,
        JSON.stringify(autoFields), avatar || null, autoBio,
        JSON.stringify(autoQuotes), autoSystemPrompt,
        JSON.stringify(search_keywords || [name])
      ]
    )

    // Always trigger background pipeline: crawl → AI enrich → publish
    // Falls back to LLM training knowledge when Wikipedia is unavailable
    const figId = figure.id
    const figName = figure.name
    const figNameEn = figure.nameEn
    const wikiMsg = didWikipediaFetch ? '已从Wikipedia获取基本信息，正在深入抓取...' : 'Wikipedia暂不可用，将使用AI知识库进行分析...'

    crawlForFigure(figId, figName, figNameEn)
      .then(() => enrichFigure(figId))
      .then(result => {
        if (result && result.bio) {
          return pool.query(
            "UPDATE figures SET status = 'published', updated_at = NOW() WHERE id = $1",
            [figId]
          ).then(() => {
            console.log(`[admin] Auto-pipeline complete for ${figName}: enriched → published`)
          })
        } else {
          console.warn(`[admin] Auto-pipeline: enrichment returned no result for ${figName}, leaving as draft`)
        }
      })
      .catch(err => console.error(`[admin] Auto-pipeline failed for ${figName}:`, err))

    res.status(201).json({
      ...figure,
      _pipeline: { status: 'started', message: `已自动开始为「${figName}」${wikiMsg}` },
    })
  } catch (err) {
    console.error('POST /api/admin/figures error:', err)
    res.status(500).json({ error: '创建名人失败' })
  }
})

// PUT /api/admin/figures/:id — Update figure metadata
figuresAdminRouter.put('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const {
      name, name_en, era, fields, avatar, bio, quotes, system_prompt, search_keywords, status
    } = req.body

    const updates: string[] = []
    const params: unknown[] = []

    if (name !== undefined) { params.push(name); updates.push(`name = $${params.length}`) }
    if (name_en !== undefined) { params.push(name_en); updates.push(`name_en = $${params.length}`) }
    if (era !== undefined) { params.push(era); updates.push(`era = $${params.length}`) }
    if (fields !== undefined) { params.push(JSON.stringify(fields)); updates.push(`fields = $${params.length}::jsonb`) }
    if (avatar !== undefined) { params.push(avatar); updates.push(`avatar = $${params.length}`) }
    if (bio !== undefined) { params.push(bio); updates.push(`bio = $${params.length}`) }
    if (quotes !== undefined) { params.push(JSON.stringify(quotes)); updates.push(`quotes = $${params.length}::jsonb`) }
    if (system_prompt !== undefined) { params.push(system_prompt); updates.push(`system_prompt = $${params.length}`) }
    if (search_keywords !== undefined) { params.push(JSON.stringify(search_keywords)); updates.push(`search_keywords = $${params.length}::jsonb`) }
    if (status !== undefined) {
      if (!['draft', 'published', 'hidden'].includes(status)) {
        res.status(400).json({ error: '无效的状态值' })
        return
      }
      params.push(status); updates.push(`status = $${params.length}`)
    }

    if (updates.length === 0) {
      res.json({ ok: true, message: '无变更' })
      return
    }

    updates.push(`updated_at = NOW()`)
    params.push(id)

    const { rowCount } = await pool.query(
      `UPDATE figures SET ${updates.join(', ')} WHERE id = $${params.length}`,
      params
    )

    if (rowCount === 0) {
      res.status(404).json({ error: '名人不存在' })
      return
    }

    res.json({ ok: true })
  } catch (err) {
    console.error('PUT /api/admin/figures/:id error:', err)
    res.status(500).json({ error: '更新名人失败' })
  }
})

// DELETE /api/admin/figures/:id — Delete a figure (CASCADE handles sources + chunks)
figuresAdminRouter.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { rowCount } = await pool.query('DELETE FROM figures WHERE id = $1', [id])
    if (rowCount === 0) {
      res.status(404).json({ error: '名人不存在' })
      return
    }
    res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/admin/figures/:id error:', err)
    res.status(500).json({ error: '删除名人失败' })
  }
})

// POST /api/admin/figures/:id/sources — Add source material and trigger indexing
figuresAdminRouter.post('/:id/sources', async (req, res) => {
  try {
    const { id } = req.params
    const { source_type, title, url, raw_text, weight = 5 } = req.body

    if (!source_type || !['wikipedia', 'book', 'article', 'manual'].includes(source_type)) {
      res.status(400).json({ error: '无效的来源类型' })
      return
    }
    if (!raw_text?.trim()) {
      res.status(400).json({ error: '文本内容不能为空' })
      return
    }

    // Fetch figure name for knowledge content title
    const { rows: [figure] } = await pool.query(
      'SELECT name FROM figures WHERE id = $1', [id]
    )
    if (!figure) {
      res.status(404).json({ error: '名人不存在' })
      return
    }

    const { rows: [source] } = await pool.query(
      `INSERT INTO figure_sources (figure_id, source_type, title, url, raw_text, weight)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, figure_id AS "figureId", source_type AS "sourceType", title, url, weight,
                 chunk_count AS "chunkCount", created_at AS "createdAt"`,
      [id, source_type, title || null, url || null, raw_text, weight]
    )

    // Fire-and-forget indexing
    indexFigureSource(id, source.id).catch(err =>
      console.error('Background indexing failed:', err)
    )

    // Create a published knowledge content entry (fire-and-forget)
    const sourceTypeLabels: Record<string, string> = {
      book: '书籍', article: '文章', wikipedia: '百科', manual: '资料'
    }
    createContent({
      contentType: 'knowledge',
      title: title || `${figure.name} - ${sourceTypeLabels[source_type] || '资料'}`,
      body: raw_text,
      summary: raw_text.slice(0, 200),
      tags: [figure.name, sourceTypeLabels[source_type] || source_type],
      extra: {
        figureId: id,
        figureSourceId: source.id,
        sourceType: source_type,
        sourceTypeLabel: sourceTypeLabels[source_type] || source_type,
        educationLevel: 'professional',
        subject: '历史人物',
        type: 'article',
      },
      authorId: req.user!.userId,
      source: 'admin',
      skipAudit: true,
    }).then(knowledgeItem => {
      console.log(`[figures] Created knowledge content ${knowledgeItem.id} for figure source ${source.id}`)
    }).catch(err => {
      console.error('Failed to create knowledge content for figure source:', err)
    })

    res.status(201).json(source)
  } catch (err) {
    console.error('POST /api/admin/figures/:id/sources error:', err)
    res.status(500).json({ error: '添加资料来源失败' })
  }
})

// POST /api/admin/figures/:id/crawl — Trigger automatic crawling for this figure
figuresAdminRouter.post('/:id/crawl', async (req, res) => {
  try {
    const { id } = req.params

    const { rows: [figure] } = await pool.query(
      'SELECT name, name_en AS "nameEn" FROM figures WHERE id = $1',
      [id]
    )
    if (!figure) {
      res.status(404).json({ error: '名人不存在' })
      return
    }

    // Respond immediately, crawl + enrich in background
    res.json({ message: `开始为「${figure.name}」抓取资料并AI分析，请稍后查看` })

    crawlForFigure(id, figure.name, figure.nameEn)
      .then(() => enrichFigure(id))
      .then(result => {
        if (result) console.log(`[crawl] Enrichment complete for ${figure.name}: ${result.fields.length} fields, ${result.quotes.length} quotes`)
      })
      .catch(err => console.error('Background crawl/enrich failed:', err))
  } catch (err) {
    console.error('POST /api/admin/figures/:id/crawl error:', err)
    res.status(500).json({ error: '抓取触发失败' })
  }
})

// POST /api/admin/figures/:id/reindex — Reindex all sources for this figure
figuresAdminRouter.post('/:id/reindex', async (_req, res) => {
  try {
    const { id } = _req.params

    // Respond immediately, reindex in background
    res.json({ message: '重新索引已开始，请稍后查看' })

    reindexFigure(id).catch(err =>
      console.error('Background reindex failed:', err)
    )
  } catch (err) {
    console.error('POST /api/admin/figures/:id/reindex error:', err)
    res.status(500).json({ error: '重索引触发失败' })
  }
})

// POST /api/admin/figures/:id/enrich — AI-powered enrichment
figuresAdminRouter.post('/:id/enrich', async (req, res) => {
  try {
    const { id } = req.params

    const { rows: [figure] } = await pool.query(
      'SELECT id, name FROM figures WHERE id = $1', [id]
    )
    if (!figure) {
      res.status(404).json({ error: '名人不存在' })
      return
    }

    // Respond immediately, enrich in background
    res.json({ message: `AI 正在为「${figure.name}」分析和丰富资料，请稍后刷新查看` })

    enrichFigure(id).then(result => {
      if (result) {
        console.log(`[admin] Enrichment complete for ${figure.name}: ${result.fields.length} fields, ${result.quotes.length} quotes`)
      } else {
        console.warn(`[admin] Enrichment returned no result for ${figure.name}`)
      }
    }).catch(err => {
      console.error('Background enrichment failed:', err)
    })
  } catch (err) {
    console.error('POST /api/admin/figures/:id/enrich error:', err)
    res.status(500).json({ error: 'AI 丰富化失败' })
  }
})

// POST /api/admin/figures/:id/publish — One-click: crawl → enrich → publish
figuresAdminRouter.post('/:id/publish', async (req, res) => {
  try {
    const { id } = req.params

    const { rows: [figure] } = await pool.query(
      'SELECT id, name, name_en AS "nameEn", status FROM figures WHERE id = $1', [id]
    )
    if (!figure) {
      res.status(404).json({ error: '名人不存在' })
      return
    }

    // Respond immediately, run full pipeline in background
    res.json({
      message: `开始为「${figure.name}」执行完整发布流程：抓取资料 → AI 分析 → 发布`,
      stages: ['crawling', 'enriching', 'publishing'],
    })

    // Stage 1: Crawl
    try {
      await crawlForFigure(id, figure.name, figure.nameEn)
    } catch (err) {
      console.error('[publish] Crawl failed:', err)
    }

    // Stage 2: Enrich (always try — enricher falls back to LLM knowledge when no sources)
    let enriched = false
    try {
      const result = await enrichFigure(id)
      if (result && result.bio) {
        enriched = true
        console.log(`[publish] Enrichment succeeded for ${figure.name}: ${result.fields.length} fields, ${result.quotes.length} quotes`)
      } else {
        console.warn(`[publish] Enrichment returned no result for ${figure.name}`)
      }
    } catch (err) {
      console.error('[publish] Enrichment failed:', err)
    }

    // Stage 3: Publish (only if enrichment produced real content)
    if (enriched) {
      try {
        await pool.query(
          "UPDATE figures SET status = 'published', updated_at = NOW() WHERE id = $1", [id]
        )
        console.log(`[publish] Figure ${figure.name} published successfully`)
      } catch (err) {
        console.error('[publish] Failed to publish:', err)
      }
    } else {
      console.warn(`[publish] Figure ${figure.name} NOT published — enrichment did not produce valid content.`)
    }
  } catch (err) {
    console.error('POST /api/admin/figures/:id/publish error:', err)
    res.status(500).json({ error: '发布流程失败' })
  }
})

// ========== Internal helpers (not exported) ==========

interface WikiData {
  bio: string
  nameEn: string
  era: string
  fields: string[]
  quotes: string[]
}

// Wikipedia API endpoints ordered by accessibility from China:
// en.wikipedia.org (REST API) > en.wikipedia.org (MediaWiki API) > zh.wikipedia.org (often blocked)
const WIKI_ENDPOINTS = [
  (name: string) => `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`,
  (name: string) => `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(name)}&prop=extracts&exintro=1&explaintext=1&format=json&origin=*`,
  (name: string) => `https://zh.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(name)}&prop=extracts&exintro=1&explaintext=1&format=json&origin=*`,
]

async function fetchWikipediaSummary(name: string): Promise<WikiData | null> {
  for (const buildUrl of WIKI_ENDPOINTS) {
    try {
      const url = buildUrl(name)
      const resp = await fetchWithTimeout(url, 8000)
      if (!resp || !resp.ok) continue

      // Handle REST API response format
      if (url.includes('rest_v1')) {
        const summary = await resp.json() as any
        if (summary?.extract) {
          return {
            bio: summary.extract.slice(0, 2000),
            nameEn: summary.title || '',
            era: extractEra(summary.extract || ''),
            fields: [],
            quotes: [],
          }
        }
        continue
      }

      // Handle MediaWiki API response format
      const data = await resp.json() as any
      const pages = data?.query?.pages || {}
      const page = Object.values(pages)[0] as any
      if (!page || page.missing) continue

      return {
        bio: (page.extract || '').slice(0, 2000),
        nameEn: page.title || '',
        era: extractEra(page.extract || ''),
        fields: [],
        quotes: [],
      }
    } catch (err) {
      // Try next endpoint
    }
  }
  console.warn(`[wiki] All Wikipedia endpoints failed for: ${name}`)
  return null
}

function extractEra(text: string): string {
  const births = text.match(/(\d{3,4})\s*年[生]*[—–-]\s*(\d{3,4})\s*年/)
  if (births) return `${births[1]}-${births[2]}`
  const engBorn = text.match(/\((\d{4})\s*[-–]\s*(\d{4})\)/)
  if (engBorn) return `${engBorn[1]}-${engBorn[2]}`
  // Chinese classical era pattern
  const chineseEra = text.match(/(前\d+年\s*[-–至]\s*前\d+年)/)
  if (chineseEra) return chineseEra[1]
  return ''
}

async function crawlForFigure(figureId: string, name: string, nameEn?: string): Promise<void> {
  console.log(`[crawl] Starting crawl for ${name} (${figureId})`)

  // Crawl Wikipedia: try English first (more reliable from China), then Chinese
  const crawlTargets: Array<{ lang: string; queryName: string }> = []
  if (nameEn) crawlTargets.push({ lang: 'en', queryName: nameEn })
  crawlTargets.push({ lang: 'en', queryName: name })
  crawlTargets.push({ lang: 'zh', queryName: name })

  for (const { lang, queryName } of crawlTargets) {
    try {
      const baseUrl = lang === 'zh' ? 'zh.wikipedia.org' : 'en.wikipedia.org'
      const url = `https://${baseUrl}/w/api.php?action=query&titles=${encodeURIComponent(queryName)}&prop=extracts&exintro=0&explaintext=1&format=json&origin=*`
      const resp = await fetchWithTimeout(url, 10000)
      if (!resp || !resp.ok) continue

      const data = await resp.json() as any
      const pages = data?.query?.pages || {}
      const page = Object.values(pages)[0] as any
      if (!page || page.missing || !page.extract) continue

      const title = `Wikipedia ${lang.toUpperCase()} - ${page.title}`
      const { rows: [existing] } = await pool.query(
        "SELECT id FROM figure_sources WHERE figure_id = $1 AND title = $2",
        [figureId, title]
      )
      if (existing) continue

      const { rows: [source] } = await pool.query(
        `INSERT INTO figure_sources (figure_id, source_type, title, url, raw_text, weight)
         VALUES ($1, 'wikipedia', $2, $3, $4, 5)
         RETURNING id`,
        [figureId, title, url, page.extract]
      )
      await indexFigureSource(figureId, source.id)
      console.log(`[crawl] ${lang.toUpperCase()} Wikipedia article saved for ${name} (${page.extract.length} chars)`)
      break // Got a source — done
    } catch (err) {
      // Try next language/endpoint
    }
  }

  console.log(`[crawl] Crawl complete for ${name}`)
}
