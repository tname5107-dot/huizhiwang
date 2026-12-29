import { pool } from '../server/src/db/pool.js'
import * as fs from 'fs'
import * as path from 'path'

async function main() {
  const sql = fs.readFileSync(path.join(import.meta.dirname, '..', 'server', 'sql', '025_source_items.sql'), 'utf-8')
  console.log('Executing migration...')
  await pool.query(sql)
  console.log('Migration executed successfully')

  const { rows: sourceCols } = await pool.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'source_items' ORDER BY ordinal_position"
  )
  const { rows: candCols } = await pool.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'candidate_questions' ORDER BY ordinal_position"
  )
  console.log('source_items columns:', sourceCols.map((r: any) => r.column_name).join(', '))
  console.log('candidate_questions columns:', candCols.map((r: any) => r.column_name).join(', '))
  await pool.end()
}

main().catch(err => {
  console.error('Migration failed:', err.message)
  process.exit(1)
})
