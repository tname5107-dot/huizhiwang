// 化学题判分：选择题集合比对 + 填空/计算题的数值容差与有效数字校验
// 判分只发生在服务端，题目接口不下发 answer / analysis，避免前端直接读到答案。

export interface QuestionAnswer {
  value?: unknown
  blanks?: unknown[]
}

export interface SubmittedAnswer {
  value?: unknown
  blanks?: unknown[]
}

export interface BlankFeedback {
  index: number
  expected: string
  given: string
  correct: boolean
  /** 错因提示（未作答 / 数值不正确 / 有效数字不足），答对时为空 */
  hint?: string
}

export interface GradeResult {
  correct: boolean
  blanks: BlankFeedback[]
}

/** 数值容差：0.1% 相对误差，外加一个极小的绝对误差兜底 */
const REL_TOL = 1e-3
const ABS_TOL = 1e-6

interface ParsedNumber {
  raw: number
  percent: boolean
  /** 有效数字位数（整数末尾的 0 视为不有效，避免把 160 判成 3 位） */
  digits: number
}

const SUPERSCRIPT_MAP: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '⁼': '=',
}
const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  '₊': '+', '₋': '-',
}

function toHalfWidth(input: string): string {
  return input
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼]/g, ch => SUPERSCRIPT_MAP[ch] ?? ch)
    .replace(/[₀₁₂₃₄₅₆₇₈₉₊₋]/g, ch => SUBSCRIPT_MAP[ch] ?? ch)
}

/**
 * 答案文本归一化：全角/上下标 Unicode 转半角、剥离 `$...$` 与 `\ce{}` / `\text{}` 包装、
 * 去掉空格与 LaTeX 上下标标记，并统一常见离子电荷写法，让下列写法都能互认：
 * `$\ce{Fe^{3+}}$`、`Fe³⁺`、`Fe^3+`、`Fe3+`、`Fe+3`、`Fe(3+)`、`Fe(+3)`。
 */
export function normalizeAnswerText(raw: unknown): string {
  if (raw === null || raw === undefined) return ''
  let text = toHalfWidth(String(raw))
  // 反复剥离一层层 LaTeX 包装（\ce{...}、\text{...}、\mathrm{...}）
  for (let i = 0; i < 4; i++) {
    const next = text.replace(/\\[a-zA-Z]+\s*\{([^{}]*)\}/g, '$1')
    if (next === text) break
    text = next
  }
  text = text.replace(/\\[a-zA-Z]+/g, '')
  text = text.replace(/[$^_{}\s]/g, '')
  // 括号电荷 Fe(3+) / Fe(+3) → Fe3+
  text = text.replace(/(?<=[A-Za-z\)\]])\(([+-]\d?|\d?[+-])\)/g, (_all, charge: string) => {
    const num = charge.replace(/[+-]/g, '')
    const sign = charge.match(/[+-]/)?.[0] ?? ''
    return num + sign
  })
  // 电荷正负号写在数字前 Fe+3 → Fe3+（仅当紧跟在元素后且位于物种末尾）
  text = text.replace(/(?<=[A-Za-z\)\]])([+-])(\d)(?=[+-]|$)/g, '$2$1')
  // 电荷为 1 时省略数字：H1+ / H(+1) / H+1 都应与 H+ 互认
  text = text.replace(/(?<=[A-Za-z\)\]])1(?=[+-])/g, '')
  return text.trim()
}

function significantDigits(numeric: string): number {
  const unsigned = numeric.replace(/^[+-]/, '').replace(/[eE][+-]?\d+$/, '')
  const digits = unsigned.replace('.', '').replace(/^0+/, '')
  if (!digits) return 1
  if (unsigned.includes('.')) return digits.length
  const trimmed = digits.replace(/0+$/, '')
  return trimmed.length || 1
}

function parseNumber(text: string): ParsedNumber | null {
  const cleaned = text.replace(/[,，]/g, '').replace(/[。．]/g, '.')
  const match = cleaned.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(%?)$/)
  if (!match) return null
  const raw = Number(match[1])
  if (!Number.isFinite(raw)) return null
  return { raw, percent: match[2] === '%', digits: significantDigits(match[1]) }
}

function withinTolerance(a: number, b: number): boolean {
  if (a === b) return true
  return Math.abs(a - b) <= Math.abs(b) * REL_TOL + ABS_TOL
}

/** 允许「80」与「80%」、「0.8」与「80%」两种写法互认 */
function numbersMatch(given: ParsedNumber, expected: ParsedNumber): boolean {
  if (withinTolerance(given.raw, expected.raw)) return true
  const givenValue = given.percent ? given.raw / 100 : given.raw
  const expectedValue = expected.percent ? expected.raw / 100 : expected.raw
  return withinTolerance(givenValue, expectedValue)
}

function roundToSignificant(value: number, digits: number): number {
  if (value === 0) return 0
  const magnitude = Math.floor(Math.log10(Math.abs(value)))
  const factor = Math.pow(10, digits - 1 - magnitude)
  return Math.round(value * factor) / factor
}

function compareBlank(givenRaw: unknown, expectedRaw: unknown): { correct: boolean; hint?: string } {
  const givenText = givenRaw === null || givenRaw === undefined ? '' : String(givenRaw)
  if (!givenText.trim()) return { correct: false, hint: '未作答' }

  const givenNumber = parseNumber(normalizeAnswerText(givenText))
  const expectedNumber = parseNumber(normalizeAnswerText(expectedRaw))

  if (givenNumber && expectedNumber) {
    const exactish = numbersMatch(givenNumber, expectedNumber)
    // 多保留几位小数（如 2.925 对 2.93）也算对：四舍五入到标准答案精度即可
    const roundedMatch = withinTolerance(
      roundToSignificant(givenNumber.raw, expectedNumber.digits),
      expectedNumber.raw
    )
    if (!exactish && !roundedMatch) return { correct: false, hint: '数值不正确' }

    // 有效数字仅对带小数位的标准答案严格校验（整数末尾 0 的位数本身有歧义）
    const expectedHasDecimal = String(expectedRaw).includes('.')
    if (expectedHasDecimal && givenNumber.digits < expectedNumber.digits) {
      return { correct: false, hint: `有效数字不足，应保留 ${expectedNumber.digits} 位` }
    }
    return { correct: true }
  }

  const givenNorm = normalizeAnswerText(givenText)
  const expectedNorm = normalizeAnswerText(expectedRaw)
  if (givenNorm && givenNorm === expectedNorm) return { correct: true }
  // 化学式 / SMILES 大小写差异（如 cco 对 CCO）不判错
  if (givenNorm && givenNorm.toLowerCase() === expectedNorm.toLowerCase()) return { correct: true }
  return { correct: false, hint: '与标准答案不一致' }
}

function normalizeChoiceList(value: unknown): string[] {
  const list = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,，、;；\s]+/)
      : []
  const keys = list
    .map(item => normalizeAnswerText(item).toUpperCase())
    .filter(Boolean)
  return [...new Set(keys)].sort()
}

function normalizeJudgeValue(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const text = normalizeAnswerText(value).toLowerCase()
  if (!text) return null
  if (['true', 't', 'y', 'yes', '对', '正确', '是', '√'].includes(text)) return true
  if (['false', 'f', 'n', 'no', '错', '错误', '否', '×', 'x'].includes(text)) return false
  return null
}

/**
 * 判分入口：按题目类型与标准答案结构选择比对方式。
 * blanks 数组存在时按空逐一判分（全对才算对）；judge 比布尔；多选比集合；其余比文本/数值。
 */
export function gradeAnswer(
  question: { type: string; answer: QuestionAnswer },
  submitted: SubmittedAnswer
): GradeResult {
  const canonical = question.answer ?? {}

  if (Array.isArray(canonical.blanks) && canonical.blanks.length > 0) {
    const given = Array.isArray(submitted.blanks) ? submitted.blanks : []
    const blanks: BlankFeedback[] = canonical.blanks.map((expected, index) => {
      const givenText = given[index] === null || given[index] === undefined ? '' : String(given[index])
      const outcome = compareBlank(givenText, expected)
      return {
        index,
        expected: expected === null || expected === undefined ? '' : String(expected),
        given: givenText,
        correct: outcome.correct,
        ...(outcome.hint ? { hint: outcome.hint } : {}),
      }
    })
    return { correct: blanks.every(blank => blank.correct), blanks }
  }

  if (typeof canonical.value === 'boolean') {
    const given = normalizeJudgeValue(submitted.value)
    return { correct: given !== null && given === canonical.value, blanks: [] }
  }

  if (Array.isArray(canonical.value)) {
    const expected = normalizeChoiceList(canonical.value)
    const given = normalizeChoiceList(submitted.value)
    const correct = expected.length === given.length && expected.every((key, i) => key === given[i])
    return { correct, blanks: [] }
  }

  if (canonical.value !== undefined && canonical.value !== null) {
    const givenValue = Array.isArray(submitted.value) ? submitted.value[0] : submitted.value
    const outcome = compareBlank(givenValue, canonical.value)
    return { correct: outcome.correct, blanks: [] }
  }

  return { correct: false, blanks: [] }
}
