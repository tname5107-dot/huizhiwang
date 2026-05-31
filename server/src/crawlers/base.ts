import { pool } from '../db/pool.js'

export interface CrawlerItem {
  title: string
  summary: string
  content: string
  category: string
  tags: string[]
  source: string
  sourceUrl?: string
  authorName?: string
}

export interface CrawlerStats {
  source: string
  total: number
  inserted: number
  skipped: number
  errors: number
}

export abstract class BaseCrawler {
  abstract name: string
  abstract source: string

  abstract crawl(): AsyncGenerator<CrawlerItem, void, unknown>

  protected async saveItem(item: CrawlerItem): Promise<'inserted' | 'skipped'> {
    const exists = await this.checkDuplicate(item)
    if (exists) return 'skipped'

    const fullContent = item.content || item.summary
    const status = 'published'

    const extra = JSON.stringify({ category: item.category, source: item.source, sourceUrl: item.sourceUrl || null })
    const { rows: [created] } = await pool.query(
      `INSERT INTO contents (content_type, title, summary, body, extra, tags, author_id, source, status, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id`,
      [
        this.contentType(),
        item.title.slice(0, 500),
        item.summary?.slice(0, 1000) || '',
        fullContent,
        extra,
        item.tags || [],
        this.authorId(),
        'crawler',
        status,
        status === 'published' ? new Date().toISOString() : null,
      ]
    )
    return 'inserted'
  }

  private async checkDuplicate(item: CrawlerItem): Promise<boolean> {
    const { rows } = await pool.query(
      `SELECT id FROM contents WHERE title = $1 AND content_type = $2 AND extra->>'source' = $3 LIMIT 1`,
      [item.title.slice(0, 500), this.contentType(), item.source]
    )
    return rows.length > 0
  }

  protected abstract contentType(): string
  protected abstract authorId(): string

  async run(): Promise<CrawlerStats> {
    const stats: CrawlerStats = { source: this.source, total: 0, inserted: 0, skipped: 0, errors: 0 }
    console.log(`[${this.name}] Starting crawl...`)

    try {
      for await (const item of this.crawl()) {
        stats.total++
        try {
          const result = await this.saveItem(item)
          if (result === 'inserted') stats.inserted++
          else stats.skipped++
        } catch (err) {
          stats.errors++
          console.error(`[${this.name}] Error saving "${item.title.slice(0, 50)}":`, (err as Error).message)
        }
      }
    } catch (err) {
      console.error(`[${this.name}] Crawl error:`, (err as Error).message)
    }

    console.log(`[${this.name}] Done: ${stats.inserted} inserted, ${stats.skipped} skipped, ${stats.errors} errors`)
    return stats
  }
}
