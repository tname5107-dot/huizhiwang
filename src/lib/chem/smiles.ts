/**
 * 轻量 SMILES 解析器（不依赖任何化学运行时）。
 * 支持有机子集 + 方括号原子（同位素/电荷/显式氢）、支链、环闭合、键级、芳香性。
 * 不处理立体化学（@/@@ 会被读取但不参与几何），也不做规范化。
 */

export interface SmilesAtom {
  element: string
  aromatic: boolean
  charge: number
  /** 方括号里显式写出的氢数；null 表示按价态推断 */
  explicitH: number | null
  /** 由价态推断或显式指定的氢原子数 */
  implicitH: number
  /** 1 = sp，2 = sp²，3 = sp³ */
  hybridization: 1 | 2 | 3
  neighbors: number[]
  bondIndexes: number[]
  inRing: boolean
}

export interface SmilesBond {
  a: number
  b: number
  /** 1 / 1.5 / 2 / 3 */
  order: number
  aromatic: boolean
  /** 是否来自环闭合编号 */
  ring: boolean
}

export interface MoleculeGraph {
  smiles: string
  atoms: SmilesAtom[]
  bonds: SmilesBond[]
  /** 最小环集合（原子下标环序列） */
  rings: number[][]
  formula: string
}

const VALENCES: Record<string, number[]> = {
  H: [1],
  B: [3],
  C: [4],
  N: [3, 5],
  O: [2],
  F: [1],
  Si: [4],
  P: [3, 5],
  S: [2, 4, 6],
  Cl: [1, 3, 5, 7],
  Br: [1, 3, 5, 7],
  I: [1, 3, 5, 7],
}

const ORGANIC_SUBSET = new Set(['B', 'C', 'N', 'O', 'P', 'S', 'F', 'Cl', 'Br', 'I'])
const AROMATIC_SUBSET = new Set(['b', 'c', 'n', 'o', 'p', 's'])

const BOND_TOKENS: Record<string, number> = {
  '-': 1,
  '=': 2,
  '#': 3,
  ':': 1.5,
  '/': 1,
  '\\': 1,
}

const MAX_ATOMS = 160

function capitalize(raw: string): string {
  if (!raw) return raw
  return raw[0].toUpperCase() + raw.slice(1)
}

interface QueueRing {
  atom: number
  order: number | null
}

export function parseSmiles(input: string): MoleculeGraph {
  const smiles = input.trim()
  if (!smiles) throw new Error('SMILES 为空')
  if (smiles.length > 400) throw new Error('SMILES 过长（上限 400 字符）')

  const atoms: SmilesAtom[] = []
  const bonds: SmilesBond[] = []
  const ringOpen = new Map<string, QueueRing>()
  const branchStack: number[] = []

  let prev: number | null = null
  let pendingBond: number | null = null
  let i = 0

  const pushAtom = (element: string, aromatic: boolean, charge: number, explicitH: number | null) => {
    if (atoms.length >= MAX_ATOMS) throw new Error(`原子数超过 ${MAX_ATOMS}，暂不支持`)
    const index = atoms.length
    atoms.push({
      element,
      aromatic,
      charge,
      explicitH,
      implicitH: 0,
      hybridization: 3,
      neighbors: [],
      bondIndexes: [],
      inRing: false,
    })
    if (prev !== null) {
      addBond(prev, index, pendingBond ?? (atoms[prev].aromatic && aromatic ? 1.5 : 1), false)
    }
    pendingBond = null
    prev = index
    return index
  }

  const addBond = (a: number, b: number, order: number, ring: boolean) => {
    if (a === b) throw new Error('SMILES 中存在自环')
    const bondIndex = bonds.length
    const isAromatic = order === 1.5
    bonds.push({ a, b, order, aromatic: isAromatic, ring })
    atoms[a].neighbors.push(b)
    atoms[a].bondIndexes.push(bondIndex)
    atoms[b].neighbors.push(a)
    atoms[b].bondIndexes.push(bondIndex)
  }

  while (i < smiles.length) {
    const ch = smiles[i]

    if (ch === '[') {
      let j = i + 1
      let depth = 1
      while (j < smiles.length && depth > 0) {
        if (smiles[j] === '[') depth++
        else if (smiles[j] === ']') depth--
        if (depth === 0) break
        j++
      }
      if (depth !== 0) throw new Error('方括号未闭合')
      pushAtom(...parseBracketAtom(smiles.slice(i + 1, j)))
      i = j + 1
      continue
    }

    if (ch === '(') {
      if (prev === null) throw new Error('支链前缺少原子')
      branchStack.push(prev)
      i++
      continue
    }

    if (ch === ')') {
      const restored = branchStack.pop()
      if (restored === undefined) throw new Error('多余的右括号')
      prev = restored
      i++
      continue
    }

    if (ch === '.') {
      prev = null
      pendingBond = null
      i++
      continue
    }

    if (ch in BOND_TOKENS) {
      pendingBond = BOND_TOKENS[ch]
      i++
      continue
    }

    if (ch === '%') {
      const label = smiles.slice(i + 1, i + 3)
      if (!/^\d{2}$/.test(label)) throw new Error('环闭合编号格式错误（应形如 %12）')
      handleRing(label)
      i += 3
      continue
    }

    if (/\d/.test(ch)) {
      handleRing(ch)
      i++
      continue
    }

    if (AROMATIC_SUBSET.has(ch)) {
      let symbol = ch
      // se / as 等两字母芳香原子（教学中很少用，但保证不误判）
      if ((ch === 's' || ch === 'a') && smiles[i + 1] === 'e') symbol = 'se'
      if (ch === 'a' && smiles[i + 1] === 's') symbol = 'as'
      pushAtom(capitalize(symbol), true, 0, null)
      i += symbol.length
      continue
    }

    if (/[A-Z]/.test(ch)) {
      let symbol = ch
      if (i + 1 < smiles.length && /[a-z]/.test(smiles[i + 1])) {
        const two = ch + smiles[i + 1]
        if (ORGANIC_SUBSET.has(two) || VALENCES[two]) {
          symbol = two
        }
      }
      if (!ORGANIC_SUBSET.has(symbol) && !VALENCES[symbol]) {
        throw new Error(`不支持的元素或写法：${symbol}`)
      }
      pushAtom(symbol, false, 0, null)
      i += symbol.length
      continue
    }

    throw new Error(`无法识别的字符：${ch}`)

    function handleRing(label: string) {
      if (prev === null) throw new Error('环闭合编号前缺少原子')
      const open = ringOpen.get(label)
      if (!open) {
        ringOpen.set(label, { atom: prev, order: pendingBond })
        pendingBond = null
        return
      }
      const aromaticDefault = atoms[open.atom].aromatic && atoms[prev].aromatic ? 1.5 : 1
      addBond(open.atom, prev, pendingBond ?? open.order ?? aromaticDefault, true)
      ringOpen.delete(label)
      pendingBond = null
    }
  }

  if (branchStack.length) throw new Error('括号不匹配')
  if (ringOpen.size) throw new Error('有未闭合的环编号')
  if (!atoms.length) throw new Error('未解析到任何原子')

  for (const atom of atoms) {
    atom.implicitH = atom.explicitH ?? inferHydrogens(atom, bonds)
    atom.hybridization = inferHybridization(atom, bonds, atoms)
  }

  const rings = findRings(atoms, bonds)
  for (const ring of rings) for (const index of ring) atoms[index].inRing = true

  return { smiles, atoms, bonds, rings, formula: buildFormula(atoms) }
}

function parseBracketAtom(body: string): [string, boolean, number, number | null] {
  let rest = body.trim()
  if (!rest) throw new Error('空的方括号')

  rest = rest.replace(/^\d+/, '') // 同位素
  const elementMatch = /^([A-Z][a-z]?|[a-z]{1,2})/.exec(rest)
  if (!elementMatch) throw new Error(`无法解析原子：[${body}]`)
  const rawSymbol = elementMatch[1]
  rest = rest.slice(rawSymbol.length)

  const aromatic = /^[a-z]/.test(rawSymbol)
  const element = capitalize(rawSymbol)

  rest = rest.replace(/^(@{1,2}(?:[A-Z]{2})?)/, '') // 手性标记，保留但不参与几何

  let explicitH: number | null = null
  const hMatch = /^H(\d*)/.exec(rest)
  if (hMatch) {
    explicitH = hMatch[1] ? Number(hMatch[1]) : 1
    rest = rest.slice(hMatch[0].length)
  }

  let charge = 0
  const chargeMatch = /^([+-]{1,3})(\d*)/.exec(rest)
  if (chargeMatch) {
    const signs = chargeMatch[1]
    const magnitude = chargeMatch[2] ? Number(chargeMatch[2]) : signs.length
    charge = (signs[0] === '+' ? 1 : -1) * magnitude
    rest = rest.slice(chargeMatch[0].length)
  }

  rest = rest.replace(/^:\d+/, '') // 原子映射编号
  if (rest.trim()) throw new Error(`方括号内有无法识别的内容：[${body}]`)

  return [element, aromatic, charge, explicitH]
}

function inferHydrogens(atom: SmilesAtom, bonds: SmilesBond[]): number {
  const used = atom.bondIndexes.reduce((sum, index) => sum + bonds[index].order, 0)
  const base = VALENCES[atom.element] ?? [4]
  const adjusted = base.map(value => Math.max(0, value + atom.charge))
  const allowed = adjusted.find(value => value >= used - 0.01)
  if (allowed === undefined) return 0
  return Math.max(0, Math.round(allowed - used))
}

function inferHybridization(atom: SmilesAtom, bonds: SmilesBond[], atoms: SmilesAtom[]): 1 | 2 | 3 {
  if (atom.aromatic) return 2
  let doubles = 0
  let triple = false
  for (const index of atom.bondIndexes) {
    const order = bonds[index].order
    if (order >= 3) triple = true
    else if (order >= 2) doubles++
  }
  const degree = atom.bondIndexes.length
  // 只有「两配位的累积双键」（丙二烯中心碳、CO₂）才是 sp；
  // 硫酸/砜里 S 虽有两个双键，但仍是四配位的四面体。
  if (triple) return 1
  if (doubles >= 2) return degree <= 2 ? 1 : 3
  if (doubles === 1) return 2
  // 酰胺氮、苯胺氮：孤对电子与相邻 π 体系共轭 → 取平面三角形
  if (atom.element === 'N' && degree === 3) {
    const conjugated = atom.neighbors.some(neighbor => {
      const neighborAtom = atoms[neighbor]
      if (neighborAtom.aromatic) return true
      return neighborAtom.bondIndexes.some(index => bonds[index].order >= 2)
    })
    if (conjugated) return 2
  }
  return 3
}

function buildFormula(atoms: SmilesAtom[]): string {
  const counts = new Map<string, number>()
  let charge = 0
  for (const atom of atoms) {
    counts.set(atom.element, (counts.get(atom.element) ?? 0) + 1)
    if (atom.implicitH > 0) counts.set('H', (counts.get('H') ?? 0) + atom.implicitH)
    charge += atom.charge
  }
  const order = (symbol: string) => (symbol === 'C' ? 0 : symbol === 'H' ? 1 : 2)
  const symbols = [...counts.keys()].sort((x, y) => {
    const diff = order(x) - order(y)
    return diff !== 0 ? diff : x.localeCompare(y)
  })
  const body = symbols
    .map(symbol => {
      const count = counts.get(symbol) ?? 0
      if (count <= 0) return ''
      return count === 1 ? symbol : `${symbol}${count}`
    })
    .join('')
  if (charge === 0) return body || '—'
  return `${body}${charge > 0 ? '+' : '−'}${Math.abs(charge) > 1 ? Math.abs(charge) : ''}`
}

/** 环闭合键 → 用「去掉该键后的最短路」还原最小环，得到近似 SSSR。 */
function findRings(atoms: SmilesAtom[], bonds: SmilesBond[]): number[][] {
  const result: number[][] = []
  const seen = new Set<string>()

  for (let bondIndex = 0; bondIndex < bonds.length; bondIndex++) {
    const bond = bonds[bondIndex]
    // 只有环闭合键能唯一确定一个环；生成树上的键会给出更大的周长环
    if (!bond.ring) continue
    const path = shortestPathExcluding(atoms, bonds, bond.a, bond.b, bondIndex)
    if (!path) continue
    const cycle = path
    if (cycle.length < 3) continue
    const key = [...cycle].sort((x, y) => x - y).join('-')
    if (seen.has(key)) continue
    seen.add(key)
    result.push(cycle)
  }

  return result.sort((x, y) => x.length - y.length)
}

function shortestPathExcluding(
  atoms: SmilesAtom[],
  bonds: SmilesBond[],
  from: number,
  to: number,
  excludedBond: number
): number[] | null {
  const previous = new Map<number, number>([[from, -1]])
  const queue = [from]
  while (queue.length) {
    const current = queue.shift()!
    if (current === to) break
    for (const bondIndex of atoms[current].bondIndexes) {
      if (bondIndex === excludedBond) continue
      const bond = bonds[bondIndex]
      const next = bond.a === current ? bond.b : bond.a
      if (previous.has(next)) continue
      previous.set(next, current)
      queue.push(next)
    }
  }
  if (!previous.has(to)) return null
  const path: number[] = []
  let node = to
  while (node !== -1) {
    path.push(node)
    node = previous.get(node) ?? -1
  }
  return path.reverse()
}
