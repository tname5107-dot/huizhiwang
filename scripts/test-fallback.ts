// Quick test: verify fallback when workstation is unreachable
// Run: npx tsx scripts/test-fallback.ts
import 'dotenv/config'
import { callWorkstationGenerate } from '../server/src/services/column/workstationClient.js'

async function main() {
  // Temporarily override WORKSTATION_URL to a non-existent port
  const original = process.env.WORKSTATION_URL
  process.env.WORKSTATION_URL = 'http://127.0.0.1:19999' // nothing running here

  console.log('[Test] Calling workstation with bad URL (should return null gracefully)…')
  const result = await callWorkstationGenerate({
    question: '测试回退',
  })

  if (result === null) {
    console.log('  ✅ Correctly returned null (will fall back to local pipeline)')
  } else {
    console.log('  ❌ Expected null but got result:', result.title)
  }

  // Restore
  process.env.WORKSTATION_URL = original
  console.log('  Done.')
}

main().catch(console.error)
