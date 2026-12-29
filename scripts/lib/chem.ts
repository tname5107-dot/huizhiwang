/**
 * 化学题库生成工具库
 *
 * 只做「可计算」的事：固定种子随机数、化学式解析、摩尔质量、方程式配平、数值格式化。
 * 所有答案都由这里的函数算出，不手写数值；手写题单独放在 handwritten.ts。
 */

export interface QuestionOption {
  key: string
  content: string
}

export type QuestionType =
  | 'single'
  | 'multi'
  | 'fill'
  | 'judge'
  | 'calc'
  | 'structure'
  | 'mechanism'
  | 'experiment'

export interface QuestionAnswer {
  value?: string | string[] | boolean
  blanks?: string[]
}

export interface GeneratedQuestion {
  /** 稳定键：同一个键永远生成同一个 UUID，便于幂等重跑 */
  key: string
  type: QuestionType
  stem: string
  options: QuestionOption[]
  answer: QuestionAnswer
  media: Record<string, unknown>
  analysis: string
  difficulty: number
  source: string
  /** 主知识点 code */
  primaryKp: string
  /** 附加知识点 code（会自动补上所属章节点） */
  extraKps: string[]
  /** 自检用：解析中必须出现的关键数值 / 结论，保证答案与解析一致 */
  proof: string[]
}

// ── 固定种子随机数（mulberry32）──────────────────────────────
export function createRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

export function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]
}

export function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

// ── 稳定 UUID（UUID v5 形式）─────────────────────────────────
import { createHash } from 'crypto'

export function stableUuid(key: string): string {
  const hex = createHash('sha1').update(`huizhi:question:${key}`).digest('hex')
  const version = `5${hex.slice(13, 16)}`
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16) + hex.slice(17, 20)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${version}-${variant}-${hex.slice(20, 32)}`
}

// ── 化学式解析 ───────────────────────────────────────────────
/** 解析化学式（支持括号与嵌套，如 Ca(OH)2、Cu(NO3)2、(NH4)2SO4） */
export function parseFormula(formula: string): Record<string, number> {
  let i = 0

  function readCount(): number {
    const start = i
    while (i < formula.length && /\d/.test(formula[i])) i += 1
    if (start === i) return 1
    return Number(formula.slice(start, i))
  }

  function parseGroup(): Record<string, number> {
    const counts: Record<string, number> = {}
    while (i < formula.length) {
      const ch = formula[i]
      if (ch === '(') {
        i += 1
        const inner = parseGroup()
        if (formula[i] !== ')') throw new Error(`化学式括号不匹配：${formula}`)
        i += 1
        const mult = readCount()
        for (const [el, n] of Object.entries(inner)) {
          counts[el] = (counts[el] ?? 0) + n * mult
        }
      } else if (ch === ')') {
        return counts
      } else if (/[A-Z]/.test(ch)) {
        let symbol = ch
        i += 1
        while (i < formula.length && /[a-z]/.test(formula[i])) {
          symbol += formula[i]
          i += 1
        }
        const n = readCount()
        counts[symbol] = (counts[symbol] ?? 0) + n
      } else {
        throw new Error(`化学式中出现无法解析的字符「${ch}」：${formula}`)
      }
    }
    return counts
  }

  const result = parseGroup()
  if (i !== formula.length) throw new Error(`化学式解析未完成：${formula}`)
  return result
}

// 相对原子质量（中学/大学通用取值，Cl 取 35.5）
export const ATOMIC_MASS: Record<string, number> = {
  H: 1,
  He: 4,
  Li: 7,
  Be: 9,
  B: 11,
  C: 12,
  N: 14,
  O: 16,
  F: 19,
  Ne: 20,
  Na: 23,
  Mg: 24,
  Al: 27,
  Si: 28,
  P: 31,
  S: 32,
  Cl: 35.5,
  Ar: 40,
  K: 39,
  Ca: 40,
  Cr: 52,
  Mn: 55,
  Fe: 56,
  Co: 59,
  Ni: 59,
  Cu: 64,
  Zn: 65,
  Br: 80,
  Ag: 108,
  I: 127,
  Ba: 137,
  Pb: 207,
}

/** 摩尔质量 M（g/mol），由化学式算出 */
export function molarMass(formula: string): number {
  const counts = parseFormula(formula)
  let mass = 0
  for (const [el, n] of Object.entries(counts)) {
    const m = ATOMIC_MASS[el]
    if (m === undefined) throw new Error(`缺少 ${el} 的相对原子质量`)
    mass += m * n
  }
  return mass
}

// ── 分数与线性方程组（配平用）────────────────────────────────
function gcd(a: number, b: number): number {
  let x = Math.abs(a)
  let y = Math.abs(b)
  while (y > 0) {
    const t = x % y
    x = y
    y = t
  }
  return x || 1
}

class Fraction {
  readonly n: number
  readonly d: number

  constructor(n: number, d = 1) {
    if (d === 0) throw new Error('分母不能为 0')
    if (d < 0) {
      n = -n
      d = -d
    }
    const g = gcd(n, d)
    this.n = n / g
    this.d = d / g
  }

  add(other: Fraction): Fraction {
    return new Fraction(this.n * other.d + other.n * this.d, this.d * other.d)
  }

  sub(other: Fraction): Fraction {
    return new Fraction(this.n * other.d - other.n * this.d, this.d * other.d)
  }

  mul(other: Fraction): Fraction {
    return new Fraction(this.n * other.n, this.d * other.d)
  }

  div(other: Fraction): Fraction {
    if (other.n === 0) throw new Error('除以零')
    return new Fraction(this.n * other.d, this.d * other.n)
  }

  isZero(): boolean {
    return this.n === 0
  }
}

function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b)
}

/**
 * 配平化学方程式：返回各物种的整数系数（按 reactants 后接 products 的顺序）。
 * 只用原子守恒做线性方程组求解，不依赖任何预置答案。
 */
export function balanceEquation(reactants: string[], products: string[]): number[] {
  const formulas = [...reactants, ...products]
  const parsed = formulas.map(parseFormula)
  const elements = [...new Set(parsed.flatMap(p => Object.keys(p)))]

  const rows = elements.length
  const cols = formulas.length
  const matrix: Fraction[][] = []
  for (let r = 0; r < rows; r += 1) {
    const row: Fraction[] = []
    for (let c = 0; c < cols; c += 1) {
      const sign = c < reactants.length ? 1 : -1
      row.push(new Fraction(sign * (parsed[c][elements[r]] ?? 0)))
    }
    matrix.push(row)
  }

  // 高斯-约当消元到行最简形
  const pivotCols: number[] = []
  let pivotRow = 0
  for (let col = 0; col < cols && pivotRow < rows; col += 1) {
    let found = -1
    for (let r = pivotRow; r < rows; r += 1) {
      if (!matrix[r][col].isZero()) {
        found = r
        break
      }
    }
    if (found === -1) continue
    ;[matrix[pivotRow], matrix[found]] = [matrix[found], matrix[pivotRow]]
    const pivot = matrix[pivotRow][col]
    for (let c = 0; c < cols; c += 1) {
      matrix[pivotRow][c] = matrix[pivotRow][c].div(pivot)
    }
    for (let r = 0; r < rows; r += 1) {
      if (r === pivotRow) continue
      const factor = matrix[r][col]
      if (factor.isZero()) continue
      for (let c = 0; c < cols; c += 1) {
        matrix[r][c] = matrix[r][c].sub(factor.mul(matrix[pivotRow][c]))
      }
    }
    pivotCols.push(col)
    pivotRow += 1
  }

  const freeCols = Array.from({ length: cols }, (_, c) => c).filter(c => !pivotCols.includes(c))
  if (freeCols.length !== 1) {
    throw new Error(`方程组的自由度为 ${freeCols.length}，无法得到唯一配平结果：${formulas.join(' + ')}`)
  }

  const free = freeCols[0]
  const solution: Fraction[] = Array.from({ length: cols }, () => new Fraction(0))
  solution[free] = new Fraction(1)
  pivotCols.forEach((col, r) => {
    solution[col] = new Fraction(0).sub(matrix[r][free])
  })

  let scale = 1
  for (const value of solution) scale = lcm(scale, value.d)
  const ints = solution.map(value => (value.n * scale) / value.d)

  let common = ints.reduce((acc, value) => gcd(acc, value), 0)
  if (common === 0) throw new Error('配平结果为全零')
  const normalized = ints.map(value => value / common)

  const sign = normalized[0] < 0 ? -1 : 1
  const result = normalized.map(value => value * sign)

  if (result.some(value => value <= 0 || !Number.isInteger(value))) {
    throw new Error(`配平系数非法：${result.join(',')}`)
  }
  verifyBalance(reactants, products, result)
  return result
}

/** 用原子守恒校验配平结果，防止解析或消元出错 */
export function verifyBalance(reactants: string[], products: string[], coefficients: number[]): void {
  const n = reactants.length
  const left: Record<string, number> = {}
  const right: Record<string, number> = {}
  reactants.forEach((formula, i) => {
    for (const [el, count] of Object.entries(parseFormula(formula))) {
      left[el] = (left[el] ?? 0) + count * coefficients[i]
    }
  })
  products.forEach((formula, i) => {
    for (const [el, count] of Object.entries(parseFormula(formula))) {
      right[el] = (right[el] ?? 0) + count * coefficients[n + i]
    }
  })
  for (const el of new Set([...Object.keys(left), ...Object.keys(right)])) {
    if ((left[el] ?? 0) !== (right[el] ?? 0)) {
      throw new Error(`${el} 原子不守恒：左 ${left[el] ?? 0}，右 ${right[el] ?? 0}`)
    }
  }
}

/** 把化学方程式渲染成 `\ce{...}` 内的字符串 */
export function equationTex(reactants: string[], products: string[], coefficients: number[], arrow = '->'): string {
  const term = (formula: string, coeff: number) => (coeff === 1 ? `\\ce{${formula}}` : `${coeff}\\ce{${formula}}`)
  const left = reactants.map((f, i) => term(f, coefficients[i])).join(' + ')
  const right = products.map((f, i) => term(f, coefficients[reactants.length + i])).join(' + ')
  return `${left} ${arrow} ${right}`
}

// ── 数值格式化 ───────────────────────────────────────────────
/** 保留 3 位有效数字（去掉多余的 0） */
export function sig3(value: number): string {
  if (!Number.isFinite(value)) throw new Error(`非法数值：${value}`)
  if (value === 0) return '0'
  return String(Number(value.toPrecision(3)))
}

/** 保留固定小数位（去掉末尾 0，但至少保留整数位） */
export function fixed(value: number, digits: number): string {
  const text = value.toFixed(digits)
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text
}

/** 科学计数法的 LaTeX 片段（不含 $） */
export function sciTex(value: number, digits = 3): string {
  if (value === 0) return '0'
  const exp = Math.floor(Math.log10(Math.abs(value)))
  const mantissa = value / 10 ** exp
  const mantissaText = String(Number(mantissa.toFixed(digits - 1)))
  const sign = mantissa < 0 ? '-' : ''
  return `${sign}${mantissaText.replace('-', '')}\\times 10^{${exp}}`
}

/** 带符号的化合价，如 +7、-2（整数化合价为主，分数按三分之一处理） */
export function signed(value: number): string {
  if (Number.isInteger(value)) return value > 0 ? `+${value}` : `${value}`
  const thirds = Math.round(Math.abs(value) * 3)
  return `${value > 0 ? '+' : '-'}\\dfrac{${thirds}}{3}`
}

/** 生成 A/B/C/D 选项 */
export function option(key: string, content: string): QuestionOption {
  return { key, content }
}

/** 由正确答案与干扰项组成单选（自动去重、打乱、定位正确项） */
export function singleFromOptions(
  rng: () => number,
  correct: string,
  distractors: string[],
): { options: QuestionOption[]; answer: QuestionAnswer; correctKey: string } {
  const unique: string[] = []
  for (const item of [correct, ...distractors]) {
    if (!unique.includes(item)) unique.push(item)
  }
  if (unique.length < 4) {
    throw new Error(`选项不足 4 个：${unique.join(' / ')}`)
  }
  const chosen = shuffle(rng, unique.slice(0, 4))
  const keys = ['A', 'B', 'C', 'D']
  const options = chosen.map((content, i) => option(keys[i], content))
  const correctKey = keys[chosen.indexOf(correct)]
  return { options, answer: { value: correctKey }, correctKey }
}
