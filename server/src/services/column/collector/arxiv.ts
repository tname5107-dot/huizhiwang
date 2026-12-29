// arXiv collector — extracts student-relevant questions from paper abstracts
// Searches arXiv for education-related papers, extracts research questions as candidate content
import { pool } from '../../../db/pool.js'
import { createHash } from 'crypto'
import type { ISourceCollector, SourceItem, CollectorStats } from './interface.js'

interface ArxivEntry {
  id: string
  title: string
  summary: string
  published: string
  authors?: Array<{ name: string }>
  link?: string
  category?: string
}

// Education & learning-related arXiv categories
const EDUCATION_CATEGORIES = [
  'cs.CY',  // Computers and Society (education technology)
  'cs.CL',  // Computation and Language (NLP, language learning)
  'cs.AI',  // Artificial Intelligence
  'physics.ed-ph', // Physics Education
  'math.HO',  // History and Overview (math education)
]

export class ArxivCollector implements ISourceCollector {
  readonly platform = 'arxiv' as const
  readonly name = 'arXiv 教育论文采集器'
  private maxResults: number

  constructor(maxResults = 30) {
    this.maxResults = maxResults
  }

  async collect(since?: Date): Promise<SourceItem[]> {
    const results: SourceItem[] = []

    for (const category of EDUCATION_CATEGORIES) {
      try {
        const searchQuery = `cat:${category}`
        const url = `http://export.arxiv.org/api/query?search_query=${encodeURIComponent(searchQuery)}&max_results=${this.maxResults}&sortBy=submittedDate&sortOrder=descending`

        const resp = await fetch(url, { signal: AbortSignal.timeout(30000) })
        const xml = await resp.text()

        // Simple XML parsing (avoid heavy deps like xml2js for server)
        const entries = this.parseArxivXml(xml)
        console.log(`[arXiv Collector] ${category}: ${entries.length} entries`)

        for (const entry of entries) {
          const publishedDate = new Date(entry.published)
          if (since && publishedDate < since) continue

          results.push({
            source: 'arxiv',
            rawId: entry.id,
            title: entry.title.trim(),
            content: entry.summary.trim(),
            url: entry.link,
            authorName: entry.authors?.[0]?.name,
            collectedAt: new Date(),
            metadata: {
              category,
              published: entry.published,
              authors: entry.authors?.map(a => a.name) || [],
              arxivId: entry.id.replace('http://arxiv.org/abs/', ''),
            },
          })
        }

        // Rate limit: arXiv asks for 1 request per 3 seconds
        await new Promise(r => setTimeout(r, 3000))
      } catch (err) {
        console.error(`[arXiv Collector] Failed for ${category}:`, (err as Error).message)
      }
    }

    return results
  }

  private parseArxivXml(xml: string): ArxivEntry[] {
    const entries: ArxivEntry[] = []
    // Parse <entry> elements with regex (robust enough for arXiv's consistent XML)
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/g
    let match
    while ((match = entryRegex.exec(xml)) !== null) {
      const block = match[1]
      entries.push({
        id: this.extractTag(block, 'id'),
        title: this.extractTag(block, 'title'),
        summary: this.extractTag(block, 'summary'),
        published: this.extractTag(block, 'published'),
        link: this.extractAttr(block, 'link', 'href'),
        authors: this.extractAuthors(block),
        category: this.extractAttr(block, 'category', 'term'),
      })
    }
    return entries
  }

  private extractTag(xml: string, tag: string): string {
    const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`))
    return m ? m[1].replace(/<[^>]+>/g, '').trim() : ''
  }

  private extractAttr(xml: string, tag: string, attr: string): string {
    const m = xml.match(new RegExp(`<${tag}[^>]*${attr}="([^"]*)"`))
    return m ? m[1] : ''
  }

  private extractAuthors(xml: string): Array<{ name: string }> {
    const result: Array<{ name: string }> = []
    const regex = /<author>[\s\S]*?<name>([^<]+)<\/name>[\s\S]*?<\/author>/g
    let m
    while ((m = regex.exec(xml)) !== null) {
      result.push({ name: m[1].trim() })
    }
    return result
  }

  async saveItems(items: SourceItem[]): Promise<CollectorStats> {
    const stats: CollectorStats = { platform: 'arxiv', total: items.length, inserted: 0, skipped: 0, errors: 0, durationMs: 0 }
    const start = Date.now()

    for (const item of items) {
      try {
        const contentHash = createHash('md5').update(item.content).digest('hex')
        await pool.query(
          `INSERT INTO source_items (source, raw_id, title, content, url, author_name, collected_at, metadata, content_hash)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (source, raw_id) DO NOTHING`,
          [
            item.source,
            item.rawId,
            item.title.slice(0, 2000),
            item.content.slice(0, 5000),
            item.url || null,
            item.authorName || null,
            item.collectedAt.toISOString(),
            JSON.stringify(item.metadata || {}),
            contentHash,
          ]
        )
        stats.inserted++
      } catch (err) {
        stats.errors++
        console.error(`[arXiv Collector] Error saving "${item.title.slice(0, 50)}":`, (err as Error).message)
      }
    }

    stats.durationMs = Date.now() - start
    console.log(`[arXiv Collector] Done: ${stats.inserted} inserted, ${stats.skipped} skipped, ${stats.errors} errors in ${stats.durationMs}ms`)
    return stats
  }
}
