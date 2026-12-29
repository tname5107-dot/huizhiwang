import fs from 'node:fs'
import pg from 'pg'

const BASE = 'http://localhost:3001/api'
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

const jar = new Map()
function absorb(res) {
  const cookies = res.headers.getSetCookie?.() ?? []
  for (const raw of cookies) {
    const [pair] = raw.split(';')
    const idx = pair.indexOf('=')
    jar.set(pair.slice(0, idx), pair.slice(idx + 1))
  }
}
function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ')
}
async function req(method, path, body) {
  const headers = { Cookie: cookieHeader() }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (jar.has('csrf_token')) headers['X-CSRF-Token'] = decodeURIComponent(jar.get('csrf_token'))
  const res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  absorb(res)
  const data = await res.json().catch(() => null)
  return { status: res.status, data }
}

const username = `practice_test_${Date.now()}`
const csrf = await req('GET', '/auth/csrf')
console.log('csrf:', csrf.status)
const reg = await req('POST', '/auth/register', { username, password: 'Test123456' })
console.log('register:', reg.status, reg.data?.user?.id, reg.data?.error ?? '')
const userId = reg.data?.user?.id
if (!userId) process.exit(1)

const session = await req('POST', '/practice/sessions', { size: 10 })
console.log('session:', session.status, 'attemptId:', session.data?.attemptId, 'items:', session.data?.items?.length)
const attemptId = session.data?.attemptId

// 3 次作答：1 错（judge false）、1 对（judge true）、1 我不会
const answers = [
  { qid: 'f0000000-0000-4000-8000-000000000003', answer: { value: false } },
  { qid: 'f0000000-0000-4000-8000-000000000027', answer: { value: true } },
  { qid: 'f0000000-0000-4000-8000-000000000005', answer: {}, giveUp: true },
]
for (const item of answers) {
  const r = await req('POST', '/practice/answer', {
    questionId: item.qid,
    attemptId,
    durationSec: 9,
    giveUp: item.giveUp ?? false,
    answer: item.answer,
  })
  console.log(
    `answer ${item.qid.slice(-2)}: http=${r.status} correct=${r.data?.correct} saved=${r.data?.saved} attemptId=${r.data?.attemptId?.slice(0, 8)}`
  )
}

const finish = await req('POST', `/practice/attempts/${attemptId}/finish`, { durationSec: 42 })
console.log('finish:', finish.status, JSON.stringify(finish.data?.attempt ?? finish.data))

const { rows: attempts } = await pool.query(
  `SELECT total_count, answered_count, correct_count, score::float, duration_sec, finished_at IS NOT NULL AS finished
   FROM attempts WHERE id = $1`,
  [attemptId]
)
const { rows: aa } = await pool.query(
  `SELECT question_id, is_correct, score::float, duration_sec FROM attempt_answers WHERE attempt_id = $1 ORDER BY created_at`,
  [attemptId]
)
const { rows: wb } = await pool.query(
  `SELECT question_id, wrong_count, mastered FROM wrong_book WHERE user_id = $1`,
  [userId]
)
const { rows: km } = await pool.query(
  `SELECT mastery::float, attempt_count, correct_count FROM kp_mastery WHERE user_id = $1`,
  [userId]
)
console.log('DB attempts:', JSON.stringify(attempts))
console.log('DB attempt_answers:', JSON.stringify(aa))
console.log('DB wrong_book:', JSON.stringify(wb))
console.log('DB kp_mastery:', JSON.stringify(km))

// 清理测试用户（级联删除 attempts / attempt_answers / wrong_book / kp_mastery）
await pool.query('DELETE FROM users WHERE id = $1', [userId])
const { rows: left } = await pool.query('SELECT COUNT(*)::int AS c FROM attempts WHERE id = $1', [attemptId])
console.log('cleanup ok, remaining attempts:', left[0].c)
await pool.end()
