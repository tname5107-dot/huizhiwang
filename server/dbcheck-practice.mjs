import fs from 'node:fs'
import pg from 'pg'

const envPath = 'D:/jiajiao/server/.env'
const env = Object.fromEntries(
  fs
    .readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .filter(line => line && !line.trim().startsWith('#') && line.includes('='))
    .map(line => {
      const idx = line.indexOf('=')
      return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()]
    })
)

const pool = new pg.Pool({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } })

const tables = ['knowledge_points', 'questions', 'question_kps', 'attempts', 'attempt_answers', 'wrong_book', 'kp_mastery']
for (const table of tables) {
  try {
    const { rows } = await pool.query(`SELECT COUNT(*)::int AS c FROM ${table}`)
    console.log(table, '=>', rows[0].c)
  } catch (err) {
    console.log(table, '!! MISSING:', err.message)
  }
}

try {
  const { rows } = await pool.query(`SELECT type, COUNT(*)::int AS c FROM questions GROUP BY type ORDER BY type`)
  console.log('types:', rows.map(r => `${r.type}=${r.c}`).join(' '))
  const { rows: judge } = await pool.query(`SELECT id, type, options, answer FROM questions WHERE type = 'judge'`)
  console.log('judge rows:', JSON.stringify(judge, null, 2))
  const { rows: status } = await pool.query(`SELECT status, COUNT(*)::int AS c FROM questions GROUP BY status`)
  console.log('status:', status.map(r => `${r.status}=${r.c}`).join(' '))
} catch (err) {
  console.log('query failed:', err.message)
}

await pool.end()
