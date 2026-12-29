// Column V2 — cron-based scheduler for automated collection + distillation
// Full collection: 2:00 AM daily | Incremental: every 6 hours
import cron from 'node-cron'
import { runAllCollectors } from './collector/index.js'
import { runDistillation } from './distiller.js'

let jobs: cron.ScheduledTask[] = []

export function startColumnScheduler(): void {
  console.log('[Column Scheduler] Starting...')

  // Full collection + distillation: daily at 2:00 AM
  jobs.push(cron.schedule('0 2 * * *', async () => {
    console.log('[Column Scheduler] Running full collection + distillation...')
    try {
      const stats = await runAllCollectors()
      console.log('[Column Scheduler] Collection stats:', JSON.stringify(stats))
      const distStats = await runDistillation()
      console.log('[Column Scheduler] Distillation stats:', JSON.stringify(distStats))
    } catch (err) {
      console.error('[Column Scheduler] Full run failed:', err)
    }
  }))

  // Incremental collection: every 6 hours (8:00, 14:00, 20:00) — avoid 2am full run overlap
  jobs.push(cron.schedule('0 8,14,20 * * *', async () => {
    console.log('[Column Scheduler] Running incremental collection...')
    try {
      // Collect items since 6 hours ago
      const since = new Date(Date.now() - 6 * 60 * 60 * 1000)
      const stats = await runAllCollectors(since)
      console.log('[Column Scheduler] Incremental stats:', JSON.stringify(stats))
    } catch (err) {
      console.error('[Column Scheduler] Incremental run failed:', err)
    }
  }))

  console.log(`[Column Scheduler] Started ${jobs.length} jobs`)
}

export function stopColumnScheduler(): void {
  for (const job of jobs) job.stop()
  jobs = []
  console.log('[Column Scheduler] Stopped')
}
