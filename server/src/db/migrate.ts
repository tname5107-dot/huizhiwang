import { readFileSync, readdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { pool } from './pool.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const sqlDir = join(__dirname, '../../sql')

async function migrate() {
  console.log('Running migrations...')

  const files = readdirSync(sqlDir).filter(f => f.endsWith('.sql')).sort()

  for (const file of files) {
    const sql = readFileSync(join(sqlDir, file), 'utf-8')
    console.log(`  Running ${file}...`)
    try {
      await pool.query(sql)
      console.log(`  ✅ ${file}`)
    } catch (err) {
      console.error(`  ❌ ${file}: ${err}`)
      process.exit(1)
    }
  }

  console.log('Migrations complete.')
  await pool.end()
}

migrate()
