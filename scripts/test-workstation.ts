// Quick test: workstation client integration
// Run: npx tsx scripts/test-workstation.ts
import 'dotenv/config'

const WORKSTATION_URL = process.env.WORKSTATION_URL || 'http://127.0.0.1:8080'

async function main() {
  // Test 1: Health check
  console.log(`[Test 1] Checking workstation at ${WORKSTATION_URL}…`)
  try {
    const r = await fetch(`${WORKSTATION_URL}/api/dashboard`)
    const d = await r.json() as any
    console.log(`  Status: ${r.status}, DeepSeek: ${d.deepseek}, Time: ${d.time}`)
  } catch (err: any) {
    console.log(`  FAIL: ${err.message}`)
    console.log('  Start workstation first: cd d:/zhuanqian && python -m workstation.server')
    return
  }

  // Test 2: Generate educational article
  console.log('\n[Test 2] Generating educational article…')
  try {
    const r = await fetch(`${WORKSTATION_URL}/api/content/edu-generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: '大一新生怎么学高等数学？总是跟不上老师的节奏',
        style: 'column',
      }),
    })
    const d = await r.json() as any
    if (d.error) {
      console.log(`  FAIL: ${d.error}`)
      return
    }
    console.log(`  Title: ${d.title}`)
    console.log(`  Content: ${d.content?.length || 0} chars`)
    console.log(`  Chapters: ${d.outline?.chapters?.length || 0}`)
    console.log(`  Slop: ${d.slop_score?.score}/100 (${d.slop_score?.level})`)
    console.log(`  Tags: ${(d.tags || []).join(', ')}`)
    console.log('\n  ✅ Workstation Plan C integration working!')
  } catch (err: any) {
    console.log(`  FAIL: ${err.message}`)
  }
}

main().catch(console.error)
