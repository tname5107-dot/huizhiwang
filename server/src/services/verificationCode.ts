interface CodeEntry {
  code: string
  expiresAt: number
  createdAt: number
  attempts: number
}

const codes = new Map<string, CodeEntry>()
const dailyCounts = new Map<string, number>()

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now()
  const today = new Date().toISOString().slice(0, 10)

  for (const [key, entry] of codes) {
    if (now > entry.expiresAt) codes.delete(key)
  }
  for (const key of dailyCounts.keys()) {
    if (!key.startsWith(today)) dailyCounts.delete(key)
  }
}, 5 * 60 * 1000)

function makeKey(phone: string, countryCode: string): string {
  return `${countryCode}:${phone}`
}

function dailyKey(phone: string, countryCode: string): string {
  const today = new Date().toISOString().slice(0, 10)
  return `${today}:${countryCode}:${phone}`
}

function generateCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

export function sendCode(phone: string, countryCode: string): { ok: true; code?: string } | { error: string } {
  const key = makeKey(phone, countryCode)

  // Check 60s cooldown
  const existing = codes.get(key)
  if (existing && Date.now() - existing.expiresAt + 5 * 60 * 1000 < 60_000) {
    return { error: '请60秒后再试' }
  }

  // Check daily limit
  const dk = dailyKey(phone, countryCode)
  const todayCount = dailyCounts.get(dk) || 0
  if (todayCount >= 10) {
    return { error: '今日验证码发送次数已达上限' }
  }

  const code = generateCode()
  codes.set(key, { code, expiresAt: Date.now() + 5 * 60 * 1000, createdAt: Date.now(), attempts: 0 })
  dailyCounts.set(dk, todayCount + 1)

  return { ok: true, code }
}

export function verifyCode(phone: string, countryCode: string, code: string): true | string {
  const key = makeKey(phone, countryCode)
  const entry = codes.get(key)

  if (!entry) return '请先获取验证码'
  if (Date.now() > entry.expiresAt) {
    codes.delete(key)
    return '验证码已过期'
  }

  entry.attempts++
  if (entry.attempts > 5) {
    codes.delete(key)
    return '验证码错误次数过多，请重新获取'
  }

  if (entry.code !== code) return '验证码错误'

  codes.delete(key)
  return true
}
