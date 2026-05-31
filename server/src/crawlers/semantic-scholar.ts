import { BaseCrawler, type CrawlerItem } from './base.js'

const QUERIES = [
  'education+technology',
  'online+learning',
  'STEM+education',
  'higher+education+policy',
  'AI+education',
]

interface S2Paper {
  paperId: string
  title: string
  abstract: string
  year?: number
  authors?: Array<{ name: string }>
  url?: string
  fieldsOfStudy?: string[]
}

export class SemanticScholarCrawler extends BaseCrawler {
  name = 'Semantic Scholar'
  source = 'SemanticScholar'
  private maxResults: number

  constructor(maxResults = 10) {
    super()
    this.maxResults = maxResults
  }

  async *crawl(): AsyncGenerator<CrawlerItem> {
    for (const query of QUERIES) {
      const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${query}&limit=${this.maxResults}&fields=title,abstract,year,authors,url,fieldsOfStudy`
      console.log(`[S2] Searching: ${query}`)

      let data: { data?: S2Paper[] }
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
        if (!res.ok) { console.error(`[S2] HTTP ${res.status}`); continue }
        data = await res.json() as { data?: S2Paper[] }
      } catch (err) {
        console.error(`[S2] Request failed:`, (err as Error).message)
        continue
      }

      for (const paper of data.data || []) {
        if (!paper.title || !paper.abstract) continue

        yield {
          title: paper.title,
          summary: paper.abstract.slice(0, 800),
          content: paper.abstract,
          category: 'academic',
          tags: paper.fieldsOfStudy || ['学术论文'],
          source: 'Semantic Scholar',
          sourceUrl: paper.url || `https://www.semanticscholar.org/paper/${paper.paperId}`,
        }
      }

      await new Promise(r => setTimeout(r, 1000))
    }
  }

  protected contentType() { return 'news' }
  protected authorId() { return '55479cc4-53e5-4eec-9096-9ff5059732c9' }
}
