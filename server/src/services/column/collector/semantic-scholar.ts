// Semantic Scholar collector — searches for education-related papers
// Uses the free Semantic Scholar API (no API key required for basic usage)
import { pool } from '../../../db/pool.js'
import { createHash } from 'crypto'
import type { ISourceCollector, SourceItem, CollectorStats } from './interface.js'

interface S2Paper {
  paperId: string
  title: string
  abstract: string | null
  url: string | null
  year: number | null
  authors: Array<{ name: string }>
  fieldsOfStudy: string[] | null
  citationCount: number | null
  influentialCitationCount: number | null
}

interface S2Response {
  data: S2Paper[]
  offset: number
  next: number | null
}

const SEARCH_QUERIES = [
  'student learning difficulties',
  'mathematics education misconception',
  'science education student questions',
  'programming learning beginner',
]

export class SemanticScholarCollector implements ISourceCollector {
  readonly platform = 'semantic_scholar' as const
  readonly name = 'Semantic Scholar 教育论文采集器'
  private limit: number

  constructor(limit = 10) {
    this.limit = limit
  }

  async collect(since?: Date): Promise<SourceItem[]> {
    const results: SourceItem[] = []
    const baseUrl = 'https://api.semanticscholar.org/graph/v1'

    for (const query of SEARCH_QUERIES) {
      try {
        const url = `${baseUrl}/paper/search?query=${encodeURIComponent(query)}&limit=${this.limit}&fields=title,abstract,url,year,authors,fieldsOfStudy,citationCount`
        const resp = await fetch(url, { signal: AbortSignal.timeout(15000) })
        if (!resp.ok) {
          console.error(`[S2 Collector] API error for "${query}": ${resp.status}`)
          continue
        }

        const data = (await resp.json()) as S2Response
        console.log(`[S2 Collector] "${query}": ${data.data.length} papers`)

        for (const paper of data.data) {
          if (!paper.title || !paper.abstract) continue
          if (since && paper.year && paper.year < since.getFullYear() - 1) continue

          results.push({
            source: 'semantic_scholar',
            rawId: paper.paperId,
            title: paper.title,
            content: paper.abstract,
            url: paper.url || `https://www.semanticscholar.org/paper/${paper.paperId}`,
            authorName: paper.authors?.[0]?.name,
            likeCount: paper.citationCount || 0,
            commentCount: paper.influentialCitationCount || 0,
            collectedAt: new Date(),
            metadata: {
              year: paper.year,
              authors: paper.authors?.map(a => a.name) || [],
              fieldsOfStudy: paper.fieldsOfStudy || [],
              citationCount: paper.citationCount,
              query,
            },
          })
        }

        await new Promise(r => setTimeout(r, 1000))
      } catch (err) {
        console.error(`[S2 Collector] Failed for "${query}":`, (err as Error).message)
      }
    }

    return results
  }

  async saveItems(items: SourceItem[]): Promise<CollectorStats> {
    const stats: CollectorStats = { platform: 'semantic_scholar', total: items.length, inserted: 0, skipped: 0, errors: 0, durationMs: 0 }
    const start = Date.now()

    for (const item of items) {
      try {
        const contentHash = createHash('md5').update(item.content).digest('hex')
        await pool.query(
          `INSERT INTO source_items (source, raw_id, title, content, url, author_name, like_count, comment_count, collected_at, metadata, content_hash)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           ON CONFLICT (source, raw_id) DO NOTHING`,
          [
            item.source,
            item.rawId,
            item.title.slice(0, 2000),
            item.content.slice(0, 5000),
            item.url || null,
            item.authorName || null,
            item.likeCount || 0,
            item.commentCount || 0,
            item.collectedAt.toISOString(),
            JSON.stringify(item.metadata || {}),
            contentHash,
          ]
        )
        stats.inserted++
      } catch (err) {
        stats.errors++
        console.error(`[S2 Collector] Error saving "${item.title.slice(0, 50)}":`, (err as Error).message)
      }
    }

    stats.durationMs = Date.now() - start
    console.log(`[S2 Collector] Done: ${stats.inserted} inserted, ${stats.skipped} skipped, ${stats.errors} errors in ${stats.durationMs}ms`)
    return stats
  }
}
