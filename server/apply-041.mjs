import fs from 'node:fs'
import pg from 'pg'

const env = Object.fromEntries(
  fs
    .readFileSync('D:/jiajiao/server/.env', 'utf8')
    .split(/\r?\n/)
    .filter(line => line && !line.trim().startsWith('#') && line.includes('='))
    .map(line => {
      const idx = line.indexOf('=')
      return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()]
    })
)

const pool = new pg.Pool({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
const sql = fs.readFileSync('D:/jiajiao/server/sql/041_chemistry_kp_expansion.sql', 'utf8')
await pool.query(sql)
const { rows } = await pool.query(`SELECT stage, COUNT(*)::int AS c FROM knowledge_points GROUP BY stage ORDER BY stage`)
console.log('applied 041, kp by stage:', rows.map(r => `${r.stage}=${r.c}`).join(' '))
const { rows: total } = await pool.query(`SELECT COUNT(*)::int AS c FROM knowledge_points`)
console.log('total kp:', total[0].c)
await pool.end()
