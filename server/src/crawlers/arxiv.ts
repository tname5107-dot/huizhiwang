import { XMLParser } from 'fast-xml-parser'
import { BaseCrawler, type CrawlerItem } from './base.js'

const ARXIV_CATEGORIES = [
  'cs.AI', 'cs.CL', 'cs.CV', 'cs.LG', 'cs.CY',
  'stat.ML', 'physics.ed-ph', 'math.HO',
]

const CATEGORY_MAP: Record<string, string> = {
  'cs.AI': 'academic', 'cs.CL': 'academic', 'cs.CV': 'academic',
  'cs.LG': 'academic', 'stat.ML': 'academic', 'math.HO': 'academic',
  'cs.CY': 'policy', 'physics.ed-ph': 'policy',
}

interface ArxivEntry {
  id: string
  title: string
  summary: string
  published: string
  author: { name: string } | { name: string }[]
  'arxiv:primary_category'?: { '#text': string; '@_term'?: string }
  category?: { '#text': string; '@_term'?: string } | Array<{ '#text': string; '@_term'?: string }>
  link?: { '@_href'?: string; '@_title'?: string } | Array<{ '@_href'?: string; '@_title'?: string }>
}

interface ArxivFeed {
  feed?: {
    entry?: ArxivEntry | ArxivEntry[]
  }
}

export class ArxivCrawler extends BaseCrawler {
  name = 'arXiv'
  source = 'arXiv'
  private maxResults: number

  constructor(maxResults = 20) {
    super()
    this.maxResults = maxResults
  }

  async *crawl(): AsyncGenerator<CrawlerItem> {
    for (const cat of ARXIV_CATEGORIES) {
      const url = `http://export.arxiv.org/api/query?search_query=cat:${cat}&start=0&max_results=${this.maxResults}&sortBy=submittedDate&sortOrder=descending`
      console.log(`[arXiv] Fetching category: ${cat}`)

      let xml: string
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(30000) })
        if (!res.ok) { console.error(`[arXiv] HTTP ${res.status} for ${cat}`); continue }
        xml = await res.text()
      } catch (err) {
        console.error(`[arXiv] Request failed for ${cat}:`, (err as Error).message)
        continue
      }

      const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' })
      const parsed: ArxivFeed = parser.parse(xml)
      const entries = parsed.feed?.entry

      if (!entries) continue

      const list = Array.isArray(entries) ? entries : [entries]

      for (const entry of list) {
        const authors = Array.isArray(entry.author) ? entry.author : [entry.author]
        const authorName = authors[0]?.name || 'Unknown'

        const arxivId = entry.id?.replace('http://arxiv.org/abs/', '') || ''
        const arxivUrl = `https://arxiv.org/abs/${arxivId}`

        const primaryCat = entry['arxiv:primary_category']?.['#text']
          || entry['arxiv:primary_category']?.['@_term']
          || cat

        const mappedCategory = CATEGORY_MAP[primaryCat] || 'academic'

        yield {
          title: entry.title?.replace(/\s+/g, ' ').trim() || '',
          summary: entry.summary?.replace(/\s+/g, ' ').trim().slice(0, 1000) || '',
          content: entry.summary?.replace(/\s+/g, ' ').trim() || '',
          category: mappedCategory,
          tags: [primaryCat, '论文', 'arxiv'],
          source: 'arXiv',
          sourceUrl: arxivUrl,
          authorName,
        }
      }

      // Be polite to arXiv API — wait between categories
      if (ARXIV_CATEGORIES.indexOf(cat) < ARXIV_CATEGORIES.length - 1) {
        await new Promise(r => setTimeout(r, 3000))
      }
    }
  }

  protected contentType() { return 'news' }
  // system bot user (created via seed / first run)
  private _authorId = ''
  setAuthorId(id: string) { this._authorId = id }
  protected authorId() { return this._authorId || '55479cc4-53e5-4eec-9096-9ff5059732c9' }
}
