const BASE = 'http://localhost:3001/api'

const csrfRes = await fetch(BASE + '/auth/csrf')
const setCookie = csrfRes.headers.getSetCookie?.() ?? [csrfRes.headers.get('set-cookie')].filter(Boolean)
const csrfCookie = setCookie.map(c => c.split(';')[0]).find(c => c.startsWith('csrf_token='))
const csrfToken = decodeURIComponent(csrfCookie.split('=')[1])
console.log('csrf status:', csrfRes.status, 'hasCookie:', !!csrfCookie)

async function post(path, body) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: csrfCookie },
    body: JSON.stringify(body ?? {}),
  })
  return { status: res.status, data: await res.json().catch(() => null) }
}

const session = await post('/practice/sessions', { size: 10 })
console.log('sessions status:', session.status, 'items:', session.data?.items?.length, 'attemptId:', session.data?.attemptId)
const leaked = (session.data?.items ?? []).filter(q => 'answer' in q || 'analysis' in q)
console.log('leaked answer/analysis fields:', leaked.length)
console.log('sample item:', JSON.stringify(session.data?.items?.[0] ?? {}, null, 2).slice(0, 700))

const cases = [
  { name: 'judge true (correct)', qid: 'f0000000-0000-4000-8000-000000000003', answer: { value: true } },
  { name: 'judge false (wrong)', qid: 'f0000000-0000-4000-8000-000000000003', answer: { value: false } },
  { name: 'judge true #27', qid: 'f0000000-0000-4000-8000-000000000027', answer: { value: true } },
  { name: 'fill exact', qid: 'f0000000-0000-4000-8000-000000000005', answer: { blanks: ['5', '3', '4'] } },
  { name: 'fill tolerance 5.00', qid: 'f0000000-0000-4000-8000-000000000005', answer: { blanks: ['5.00', '3', '4'] } },
  { name: 'fill wrong', qid: 'f0000000-0000-4000-8000-000000000005', answer: { blanks: ['6', '3', '4'] } },
  { name: 'fill empty', qid: 'f0000000-0000-4000-8000-000000000005', answer: { blanks: ['', '', ''] } },
  { name: 'multi unordered CD', qid: 'f0000000-0000-4000-8000-000000000007', answer: { value: ['D', 'C'] } },
  { name: 'multi partial C', qid: 'f0000000-0000-4000-8000-000000000007', answer: { value: ['C'] } },
  { name: 'single correct B', qid: 'f0000000-0000-4000-8000-000000000002', answer: { value: 'B' } },
  { name: 'giveUp judge', qid: 'f0000000-0000-4000-8000-000000000003', answer: {}, giveUp: true },
  { name: 'calc #8 blanks', qid: 'f0000000-0000-4000-8000-000000000008', answer: { blanks: ['70', '0.8', '0.8'] } },
]

for (const item of cases) {
  const { status, data } = await post('/practice/answer', {
    questionId: item.qid,
    durationSec: 12,
    giveUp: item.giveUp ?? false,
    answer: item.answer,
  })
  console.log(
    `${item.name}: http=${status} correct=${data?.correct} score=${data?.score} saved=${data?.saved} blanks=${(data?.blanks ?? []).map(b => `${b.index}:${b.correct ? 'Y' : 'N'}${b.hint ? '(' + b.hint + ')' : ''}`).join(',')} hasAnswer=${data?.answer !== undefined} hasAnalysis=${!!data?.analysis}`
  )
}
