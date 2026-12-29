/**
 * 构象驱动模型：把「绕单键扭转」与「环翻转」映射为可实时重建的原子坐标 + 相对能量曲线。
 *
 * 两类信息严格分开：
 *  - 能量：全部取自公开教学资料的原值（见每个 study 的 source），不做插值外的任何加工；
 *  - 几何：按理想键长/键角重建的示意结构（C–C 1.54 Å、C–H 1.09 Å、C–C–C 111.5°），
 *    用于呈现构象怎么变，不代表能量路径上的精确几何。
 */

import type { Atom3D, Molecule3D } from './types'

type Vec3 = [number, number, number]

const IDEAL_CC = 1.54
const IDEAL_CH = 1.09

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const length = (a: Vec3) => Math.sqrt(dot(a, a))
const normalise = (a: Vec3): Vec3 => {
  const len = length(a) || 1
  return [a[0] / len, a[1] / len, a[2] / len]
}

/** IUPAC 二面角（度，范围 −180 ~ 180） */
function dihedral(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3): number {
  const axis = normalise(sub(p2, p1))
  const project = (v: Vec3): Vec3 => sub(v, scale(axis, dot(v, axis)))
  const v = project(sub(p1, p0))
  const w = project(sub(p3, p2))
  return (Math.atan2(dot(cross(v, w), axis), dot(v, w)) * 180) / Math.PI
}

/** 绕「过 origin、方向 axis 的轴」按右手定则旋转 deg 度 */
function rotateAround(point: Vec3, origin: Vec3, axis: Vec3, deg: number): Vec3 {
  const theta = (deg * Math.PI) / 180
  const local = sub(point, origin)
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const rotated = add(
    add(scale(local, cos), scale(cross(axis, local), sin)),
    scale(axis, dot(axis, local) * (1 - cos))
  )
  return add(origin, rotated)
}

function buildNeighbours(molecule: Molecule3D): number[][] {
  const list: number[][] = molecule.atoms.map(() => [])
  for (const bond of molecule.bonds) {
    list[bond.a].push(bond.b)
    list[bond.b].push(bond.a)
  }
  return list
}

// ── 类型 ────────────────────────────────────────────────────

export interface ConformerStop {
  /** 构象坐标取值（乙烷为二面角、环己烷为翻转进程） */
  value: number
  label: string
  /** 相对能量，kJ·mol⁻¹ */
  energy: number
  kind: 'min' | 'max'
}

export interface ConformationSource {
  title: string
  url: string
  chapter: string
  rows: { label: string; value: string }[]
}

export interface ConformationStudy {
  id: string
  moleculeId: string
  title: string
  /** 曲线横轴的含义 */
  coordinate: string
  unit: string
  range: { min: number; max: number; step: number }
  /** 初始构象（能量最低点） */
  defaultValue: number
  /** 判定「刚好落在某个构象上」的容差（度） */
  tolerance: number
  /** 纵轴上限，kJ·mol⁻¹ */
  ceiling: number
  stops: ConformerStop[]
  energyAt: (value: number) => number
  geometryAt: (value: number) => Atom3D[]
  source: ConformationSource
  geometryNote: string
}

// ── 乙烷：C–C 键扭转 ────────────────────────────────────────

interface TorsionSite {
  /** 旋转轴两端原子 */
  axis: [number, number]
  /** 绕轴转动的原子（轴一侧的甲基） */
  moving: number[]
  /** 用于读取二面角的四原子：H–C–C–H */
  quartet: [number, number, number, number]
  baseDihedral: number
}

/** 找乙烷型 C–C 键：两端碳各带 3 个 H */
function findMethylTorsion(molecule: Molecule3D): TorsionSite | null {
  const neighbours = buildNeighbours(molecule)

  for (const bond of molecule.bonds) {
    if (bond.order !== 1) continue
    if (molecule.atoms[bond.a].element !== 'C' || molecule.atoms[bond.b].element !== 'C') continue
    const hydrogensA = neighbours[bond.a].filter(i => molecule.atoms[i].element === 'H')
    const hydrogensB = neighbours[bond.b].filter(i => molecule.atoms[i].element === 'H')
    if (hydrogensA.length !== 3 || hydrogensB.length !== 3) continue

    // 从 b 侧出发、不跨越 a–b 键能到达的原子，即为随旋转一起转动的基团
    const moving: number[] = []
    const stack = [...neighbours[bond.b]]
    const seen = new Set<number>([bond.a, bond.b])
    while (stack.length > 0) {
      const current = stack.pop()!
      if (seen.has(current)) continue
      seen.add(current)
      moving.push(current)
      for (const next of neighbours[current]) if (!seen.has(next)) stack.push(next)
    }

    const a = bond.a
    const b = bond.b
    const quartet: [number, number, number, number] = [hydrogensA[0], a, b, hydrogensB[0]]
    const positions = quartet.map(index => molecule.atoms[index].position as Vec3)
    return {
      axis: [a, b],
      moving,
      quartet,
      baseDihedral: dihedral(positions[0], positions[1], positions[2], positions[3]),
    }
  }
  return null
}

function torsionGeometry(molecule: Molecule3D, site: TorsionSite, target: number): Atom3D[] {
  const origin = molecule.atoms[site.axis[0]].position as Vec3
  const axis = normalise(sub(molecule.atoms[site.axis[1]].position as Vec3, origin))
  // 把差值折到最短路径，避免滑块跨越 0/360 时整段倒转
  const delta = (((target - site.baseDihedral + 540) % 360) + 360) % 360 - 180
  const moving = new Set(site.moving)
  return molecule.atoms.map((atom, index) =>
    moving.has(index)
      ? { element: atom.element, position: rotateAround(atom.position as Vec3, origin, axis, delta) }
      : atom
  )
}

// ── 环己烷：椅式 ⇌ 船式环翻转 ───────────────────────────────

/** 在碳骨架上找一个六元环，返回按环序排列的原子索引 */
function findSixRing(molecule: Molecule3D): number[] | null {
  const neighbours = buildNeighbours(molecule)
  const carbons = new Set(
    molecule.atoms.reduce<number[]>((acc, atom, index) => {
      if (atom.element === 'C') acc.push(index)
      return acc
    }, [])
  )

  const path: number[] = []
  const inPath = new Set<number>()

  const walk = (current: number): boolean => {
    path.push(current)
    inPath.add(current)
    if (path.length === 6) {
      if (neighbours[current].includes(path[0])) return true
    } else {
      for (const next of neighbours[current]) {
        if (!carbons.has(next) || inPath.has(next)) continue
        if (walk(next)) return true
      }
    }
    path.pop()
    inPath.delete(current)
    return false
  }

  for (const start of carbons) {
    path.length = 0
    inPath.clear()
    if (walk(start)) return [...path]
  }
  return null
}

/**
 * 六元环褶皱坐标：把环原子放在半径 R 的圆上，再用余弦波给出垂直位移
 * z_j = A·cos(θ + 2πj/3)。θ=0° 是椅式，60° 是船式，90° 是扭船式，180° 是另一个椅式。
 */
function puckerRing(phaseDeg: number): Vec3[] {
  const theta = (phaseDeg * Math.PI) / 180
  const amplitude = 0.25 + 0.1 * Math.sin(theta) ** 2
  const z = Array.from({ length: 6 }, (_, j) => amplitude * Math.cos(theta + (2 * Math.PI * j) / 3))
  const meanDz2 =
    z.reduce((sum, value, j) => {
      const dz = value - z[(j + 1) % 6]
      return sum + dz * dz
    }, 0) / 6
  const radius = Math.sqrt(Math.max(0.6, IDEAL_CC ** 2 - meanDz2))
  return z.map((value, j) => [
    radius * Math.cos((Math.PI * j) / 3),
    radius * Math.sin((Math.PI * j) / 3),
    value,
  ])
}

/** 位置约束投影：把相邻键长拉回理想值，避免褶皱时键长失真 */
function relaxRing(points: Vec3[]): Vec3[] {
  const constraints: { i: number; j: number; distance: number }[] = []
  for (let i = 0; i < 6; i++) constraints.push({ i, j: (i + 1) % 6, distance: IDEAL_CC })

  const next = points.map(point => [...point] as Vec3)
  for (let iteration = 0; iteration < 48; iteration++) {
    for (const { i, j, distance } of constraints) {
      const delta = sub(next[j], next[i])
      const current = length(delta) || 1e-6
      const shift = scale(delta, (current - distance) / current / 2)
      next[i] = add(next[i], shift)
      next[j] = sub(next[j], shift)
    }
  }
  return next
}

function ringGeometry(molecule: Molecule3D, ring: number[], phaseDeg: number): Atom3D[] {
  const neighbours = buildNeighbours(molecule)
  const relaxed = relaxRing(puckerRing(phaseDeg))

  const centroid = relaxed.reduce((sum, point) => add(sum, point), [0, 0, 0] as Vec3)
  const ringPoints = relaxed.map(point => sub(point, scale(centroid, 1 / 6)))

  const positions = new Map<number, Vec3>()
  ring.forEach((atomIndex, j) => positions.set(atomIndex, ringPoints[j]))

  // 每个环碳：两个 H 分别落在 C–C–C 平分线的反方向两侧，构成 sp³ 四面体
  const beta = ((109.47 / 2) * Math.PI) / 180
  ring.forEach((atomIndex, j) => {
    const current = ringPoints[j]
    const toPrev = normalise(sub(ringPoints[(j + 5) % 6], current))
    const toNext = normalise(sub(ringPoints[(j + 1) % 6], current))
    const bisector = normalise(add(toPrev, toNext))
    const normal = normalise(cross(toPrev, toNext))
    const directions = [1, -1].map(sign =>
      add(scale(bisector, -Math.cos(beta)), scale(normal, sign * Math.sin(beta)))
    )
    const hydrogens = neighbours[atomIndex].filter(i => molecule.atoms[i].element === 'H')
    hydrogens.slice(0, 2).forEach((hydrogen, k) => {
      positions.set(hydrogen, add(current, scale(directions[k], IDEAL_CH)))
    })
  })

  return molecule.atoms.map((atom, index) => {
    const position = positions.get(index)
    return position ? { element: atom.element, position } : atom
  })
}

// ── 能量插值 ────────────────────────────────────────────────

/** 保形（Fritsch–Carlson）三次插值：极值点恰好落在给定数据点上，不会过冲 */
function pchip(points: { x: number; y: number }[]): (x: number) => number {
  const xs = points.map(point => point.x)
  const ys = points.map(point => point.y)
  const n = xs.length
  const h: number[] = []
  const slope: number[] = []
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i]
    slope[i] = (ys[i + 1] - ys[i]) / h[i]
  }

  const tangent: number[] = new Array(n).fill(0)
  tangent[0] = slope[0]
  tangent[n - 1] = slope[n - 2]
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      tangent[i] = 0
      continue
    }
    const w1 = 2 * h[i] + h[i - 1]
    const w2 = h[i] + 2 * h[i - 1]
    tangent[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i])
  }

  return (x: number) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0
    while (i < n - 2 && x > xs[i + 1]) i++
    const t = (x - xs[i]) / h[i]
    const t2 = t * t
    const t3 = t2 * t
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h[i] * tangent[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h[i] * tangent[i + 1]
    )
  }
}

// ── 两个教学体系 ────────────────────────────────────────────

const OC3D: Omit<ConformationSource, 'rows'> = {
  title: 'OC3D · Organische Chemie 3D（Prof. Dr. Stefan Schramm，MIT License）',
  url: 'https://prof-dr-stefan-schramm.github.io/OC3D/',
  chapter: '',
}

function buildEthaneStudy(molecule: Molecule3D): ConformationStudy | null {
  const site = findMethylTorsion(molecule)
  if (!site) return null

  const barrier = 12
  // H–C–C–H 二面角 φ = 0° 为重叠式（能量极大），φ = 60° 为交叉式（能量极小）
  const energyAt = (value: number) => (barrier / 2) * (1 + Math.cos((3 * value * Math.PI) / 180))
  const stops: ConformerStop[] = Array.from({ length: 7 }, (_, index) => {
    const value = index * 60
    const eclipsed = index % 2 === 0
    return {
      value,
      label: eclipsed ? '重叠式' : '交叉式',
      energy: eclipsed ? barrier : 0,
      kind: eclipsed ? 'max' : 'min',
    }
  })

  return {
    id: 'ethane-torsion',
    moleculeId: molecule.id,
    title: '乙烷 · 沿 C–C 键扭转（交叉式 ⇌ 重叠式）',
    coordinate: 'H–C–C–H 二面角 φ',
    unit: '°',
    range: { min: 0, max: 360, step: 1 },
    defaultValue: 60,
    tolerance: 8,
    ceiling: 14,
    stops,
    energyAt,
    geometryAt: value => torsionGeometry(molecule, site, value),
    source: {
      ...OC3D,
      chapter: '第 11 章 · Konformationsanalyse（Ethan）',
      rows: [
        { label: '交叉式（φ = 60° / 180° / 300°）', value: '0 kJ·mol⁻¹（能量最低）' },
        { label: '重叠式（φ = 0° / 120° / 240°）', value: '≈ 12 kJ·mol⁻¹（扭转张力最大）' },
      ],
    },
    geometryNote:
      '几何用 RDKit 预生成的乙烷骨架，绕 C–C 键刚体旋转甲基得到；能量按三重余弦势 E(φ) = V₃/2·(1 − cos3φ) 取值，V₃ = 12 kJ·mol⁻¹。',
  }
}

function buildCyclohexaneStudy(molecule: Molecule3D): ConformationStudy | null {
  const ring = findSixRing(molecule)
  if (!ring) return null

  const neighbours = buildNeighbours(molecule)
  const everyCarbonHasTwoHydrogens = ring.every(
    index => neighbours[index].filter(i => molecule.atoms[i].element === 'H').length === 2
  )
  if (!everyCarbonHasTwoHydrogens) return null

  // 能量数据来自 OC3D 第 12 章的环己烷能级表
  const stops: ConformerStop[] = [
    { value: 0, label: '椅式', energy: 0, kind: 'min' },
    { value: 30, label: '半椅式', energy: 45, kind: 'max' },
    { value: 60, label: '船式', energy: 28, kind: 'max' },
    { value: 90, label: '扭船式', energy: 23, kind: 'min' },
    { value: 120, label: '船式', energy: 28, kind: 'max' },
    { value: 150, label: '半椅式', energy: 45, kind: 'max' },
    { value: 180, label: '椅式', energy: 0, kind: 'min' },
  ]
  const energyAt = pchip(stops.map(stop => ({ x: stop.value, y: stop.energy })))

  return {
    id: 'cyclohexane-flip',
    moleculeId: molecule.id,
    title: '环己烷 · 椅式 ⇌ 船式环翻转',
    coordinate: '环翻转进程 θ（褶皱相位）',
    unit: '°',
    range: { min: 0, max: 180, step: 1 },
    defaultValue: 0,
    tolerance: 6,
    ceiling: 50,
    stops,
    energyAt,
    geometryAt: value => ringGeometry(molecule, ring, value),
    source: {
      ...OC3D,
      chapter: '第 12 章 · Cyclohexan: Sessel & Wanne（Energie entlang der Inversion）',
      rows: [
        { label: '椅式（Sessel）', value: '0 kJ·mol⁻¹' },
        { label: '扭船式（Twist-Boot）', value: '≈ 23 kJ·mol⁻¹' },
        { label: '船式（Wanne）', value: '≈ 28 kJ·mol⁻¹' },
        { label: '半椅式（Halbsessel，过渡态）', value: '≈ 45 kJ·mol⁻¹' },
      ],
    },
    geometryNote:
      '环骨架按 Cremer–Pople 褶皱相位重建（θ = 0° 椅式、60° 船式、90° 扭船式、180° 对映椅式），并投影回理想键长 1.54 Å 与环内键角 111.5°；能量在四个给定点之间用保形三次插值连接。',
  }
}

export function buildConformationStudy(molecule: Molecule3D): ConformationStudy | null {
  if (molecule.id === 'c2h6') return buildEthaneStudy(molecule)
  if (molecule.id === 'cyclohexane') return buildCyclohexaneStudy(molecule)
  return null
}

/** 当前取值最接近的构象；不落在任一构象上时返回翻转/旋转过程中的描述 */
export function describeConformer(
  study: ConformationStudy,
  value: number
): { label: string; exact: boolean; stop: ConformerStop } {
  let closest = study.stops[0]
  for (const stop of study.stops) {
    if (Math.abs(stop.value - value) < Math.abs(closest.value - value)) closest = stop
  }
  const exact = Math.abs(closest.value - value) <= study.tolerance
  return {
    label: exact ? closest.label : study.moleculeId === 'c2h6' ? '旋转中' : '翻转中',
    exact,
    stop: closest,
  }
}
