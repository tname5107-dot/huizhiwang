// Column V2 — collector barrel export + runAllCollectors()
import type { ISourceCollector, CollectorStats } from './interface.js'
import { RssCollector } from './rss.js'
import { ArxivCollector } from './arxiv.js'
import { SemanticScholarCollector } from './semantic-scholar.js'

export type { ISourceCollector, SourceItem, CollectorStats } from './interface.js'
export { RssCollector } from './rss.js'
export { ArxivCollector } from './arxiv.js'
export { SemanticScholarCollector } from './semantic-scholar.js'

/** Available collectors in priority order */
export function getAllCollectors(): ISourceCollector[] {
  return [
    new RssCollector(),
    new ArxivCollector(30),
    new SemanticScholarCollector(10),
    // QQ Channel collector will be added here when implemented (Task 7)
  ]
}

/** Run all collectors and save items to source_items table */
export async function runAllCollectors(since?: Date): Promise<CollectorStats[]> {
  const collectors = getAllCollectors()
  const allStats: CollectorStats[] = []

  for (const collector of collectors) {
    console.log(`[Column Collector] Starting: ${collector.name}`)
    try {
      const items = await collector.collect(since)
      console.log(`[Column Collector] ${collector.name}: collected ${items.length} items`)

      // Each collector has its own saveItems method
      const stats = await (collector as any).saveItems(items)
      allStats.push(stats)
    } catch (err) {
      console.error(`[Column Collector] ${collector.name} failed:`, (err as Error).message)
      allStats.push({
        platform: collector.platform,
        total: 0, inserted: 0, skipped: 0, errors: 1,
        durationMs: 0,
      })
    }
  }

  const total = allStats.reduce((s, st) => s + st.inserted, 0)
  console.log(`[Column Collector] All done: ${total} new items across ${allStats.length} collectors`)
  return allStats
}
