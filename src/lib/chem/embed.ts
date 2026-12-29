/**
 * 浏览器内 3D 构象生成：SMILES 图 → 近似三维坐标。
 *
 * 做法（模板 + 距离约束松弛，不做量子化学/力场优化）：
 *  1. 环先用几何模板一次性摆好（芳香/平面环 → 正多边形；环己烷 → 椅式；五元环 → 信封式），
 *     稠环则沿共享边在同一平面内延伸；
 *  2. 其余原子按母体原子的杂化模板（四面体 / 平面三角 / 直线）逐个生长：
 *     已确定方向 ≥2 时用 Kabsch(Horn 四元数) 旋转对齐模板，只剩 1 个方向时在锥面上采样，
 *     再按近距排斥、共平面性与交叉式扭转择优；
 *  3. 用距离约束松弛（键长、键角、芳环共平面、非键排斥）迭代收敛。
 *
 * 结果是教学用的示意构象：键长键角可信，扭转角与环张力不如力场优化精确，
 * 所以 UI 上标注为「即时生成」。
 */

import { elementInfo } from './elements'
import type { MoleculeGraph } from './smiles'
import type { Bond3D, Molecule3D, MoleculeGroup } from './types'

type Vec3 = [number, number, number]

interface FullAtom {
  element: string
  hybrid: 1 | 2 | 3
}

interface FullBond {
  a: number
  b: number
  order: number
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / len, v[1] / len, v[2] / len]
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

function scale(v: Vec3, k: number): Vec3 {
  return [v[0] * k, v[1] * k, v[2] * k]
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

function angleBetween(a: Vec3, b: Vec3): number {
  const cos = dot(a, b) / ((Math.hypot(...a) * Math.hypot(...b)) || 1)
  return Math.acos(Math.max(-1, Math.min(1, cos)))
}

/**
 * 理想键角（度）：按中心原子的杂化与元素微调。
 * 只有「两三个配位 + 孤对电子」的中心才收窄（水 104.5°、氨 107°、硫化氢 92°）；
 * 四配位的 S/P（硫酸根、磷酸根）仍是标准四面体。
 */
function idealAngle(element: string, hybrid: 1 | 2 | 3, degree = 4): number {
  if (hybrid === 1) return 180
  if (hybrid === 2) return 120
  if (degree >= 4) return 109.47
  if (element === 'O') return 104.5
  if (element === 'N') return degree === 3 ? 107 : 104
  if (element === 'S') return degree === 2 ? 92 : 100
  return 109.47
}

/** 理想键长（Å）：共价半径之和 × 键级收缩系数 */
function idealBondLength(a: string, b: string, order: number): number {
  const base = elementInfo(a).covalent + elementInfo(b).covalent
  const factor = order >= 3 ? 0.8 : order >= 2 ? 0.87 : order >= 1.5 ? 0.93 : 1
  return base * factor
}

const TETRAHEDRON: Vec3[] = [
  normalize([1, 1, 1]),
  normalize([1, -1, -1]),
  normalize([-1, 1, -1]),
  normalize([-1, -1, 1]),
]

const TRIGONAL: Vec3[] = [
  [1, 0, 0],
  [-0.5, Math.sqrt(3) / 2, 0],
  [-0.5, -Math.sqrt(3) / 2, 0],
]

const LINEAR: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
]

const OCTAHEDRON: Vec3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]

function bentTemplate(angleDeg: number): Vec3[] {
  const half = (angleDeg * Math.PI) / 360
  return [
    [Math.sin(half), 0, Math.cos(half)],
    [-Math.sin(half), 0, Math.cos(half)],
  ]
}

function pyramidalTemplate(angleDeg: number): Vec3[] {
  const cosTheta = Math.cos((angleDeg * Math.PI) / 180)
  const beta = Math.acos(Math.min(1, Math.sqrt(Math.max(0, (cosTheta + 0.5) / 1.5))))
  const sinBeta = Math.sin(beta)
  return [0, 1, 2].map(k => {
    const phi = (k * 2 * Math.PI) / 3
    return [sinBeta * Math.cos(phi), sinBeta * Math.sin(phi), Math.cos(beta)] as Vec3
  })
}

function templateFor(atom: FullAtom, degree: number): Vec3[] {
  if (degree >= 6) return OCTAHEDRON
  if (degree === 5) {
    return [
      [0, 0, 1],
      [0, 0, -1],
      [1, 0, 0],
      [-0.5, Math.sqrt(3) / 2, 0],
      [-0.5, -Math.sqrt(3) / 2, 0],
    ]
  }
  if (degree === 4) return atom.hybrid === 2 ? [...TRIGONAL, [0, 0, 1]] : TETRAHEDRON
  if (degree === 3) return atom.hybrid === 2 ? TRIGONAL : pyramidalTemplate(idealAngle(atom.element, 3, 3))
  if (degree === 2) return atom.hybrid === 1 ? LINEAR : bentTemplate(idealAngle(atom.element, atom.hybrid, 2))
  return [[1, 0, 0]]
}

/** Horn 四元数法：求把 src 方向集合对齐到 dst 方向集合的最优旋转 */
function rotationFromPairs(src: Vec3[], dst: Vec3[]): (v: Vec3) => Vec3 {
  const m = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  for (let k = 0; k < src.length; k++) {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) m[i][j] += src[k][i] * dst[k][j]
    }
  }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = m

  // 对称阵：其最大特征值对应的特征向量即最优四元数
  const sym = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, -xx + yy - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, -xx - yy + zz],
  ]
  const shift = 4 * src.length + 8
  for (let i = 0; i < 4; i++) sym[i][i] += shift

  let v = [0.7, 0.4, 0.4, 0.4]
  for (let iter = 0; iter < 100; iter++) {
    const next = sym.map(row => row.reduce((sum, value, j) => sum + value * v[j], 0))
    const norm = Math.hypot(...next) || 1
    v = next.map(value => value / norm)
  }

  const [qw, qx, qy, qz] = v
  const q: Vec3 = [qx, qy, qz]
  return (p: Vec3): Vec3 => {
    const t = scale(cross(q, p), 2)
    return add(add(p, scale(t, qw)), cross(q, t))
  }
}

function permutations(n: number, k: number): number[][] {
  const out: number[][] = []
  const used = new Array<boolean>(n).fill(false)
  const current: number[] = []
  const walk = () => {
    if (current.length === k) {
      out.push([...current])
      return
    }
    for (let i = 0; i < n; i++) {
      if (used[i]) continue
      used[i] = true
      current.push(i)
      walk()
      current.pop()
      used[i] = false
    }
  }
  walk()
  return out
}

function dihedral(p1: Vec3, p2: Vec3, p3: Vec3, p4: Vec3): number {
  const b1 = sub(p2, p1)
  const b2 = sub(p3, p2)
  const b3 = sub(p4, p3)
  const n1 = cross(b1, b2)
  const n2 = cross(b2, b3)
  const axis = normalize(b2)
  return Math.atan2(dot(cross(n1, axis), n2), dot(n1, n2))
}

function centroid(points: Vec3[]): Vec3 {
  if (!points.length) return [0, 0, 0]
  return scale(
    points.reduce<Vec3>((acc, p) => add(acc, p), [0, 0, 0]),
    1 / points.length
  )
}

function midpoint(a: Vec3, b: Vec3): Vec3 {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
}

function rotateAxisAngle(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const k = normalize(axis)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return add(add(scale(v, cos), scale(cross(k, v), sin)), scale(k, dot(k, v) * (1 - cos)))
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000
}

export function embedMolecule3D(
  graph: MoleculeGraph,
  meta: { id?: string; name?: string; group?: MoleculeGroup; note?: string } = {}
): Molecule3D {
  const atoms: FullAtom[] = graph.atoms.map(atom => ({ element: atom.element, hybrid: atom.hybridization }))
  const bonds: FullBond[] = graph.bonds.map(bond => ({ a: bond.a, b: bond.b, order: bond.order }))

  graph.atoms.forEach((atom, index) => {
    for (let i = 0; i < atom.implicitH; i++) {
      bonds.push({ a: index, b: atoms.length, order: 1 })
      atoms.push({ element: 'H', hybrid: 3 })
    }
  })

  const n = atoms.length
  if (n > 220) throw new Error('原子数过多（含氢超过 220），暂不支持即时生成')

  const adjacency: number[][] = Array.from({ length: n }, () => [])
  for (const bond of bonds) {
    adjacency[bond.a].push(bond.b)
    adjacency[bond.b].push(bond.a)
  }

  const bondOrderMap = new Map<number, number>()
  for (let index = 0; index < bonds.length; index++) {
    bondOrderMap.set(bonds[index].a * 10000 + bonds[index].b, bonds[index].order)
    bondOrderMap.set(bonds[index].b * 10000 + bonds[index].a, bonds[index].order)
  }
  const bondOrder = (a: number, b: number) => bondOrderMap.get(a * 10000 + b) ?? 1
  const bondLength = (a: number, b: number) => idealBondLength(atoms[a].element, atoms[b].element, bondOrder(a, b))

  const pos: Vec3[] = Array.from({ length: n }, () => [0, 0, 0])
  const placed = new Array<boolean>(n).fill(false)

  const rings = graph.rings.map(ring => ring.slice())
  const ringOf = new Map<number, number[][]>()
  for (const ring of rings) {
    for (const index of ring) {
      const list = ringOf.get(index) ?? []
      list.push(ring)
      ringOf.set(index, list)
    }
  }
  const ringIsPlanar = (ring: number[]) => ring.every(index => atoms[index].hybrid <= 2)

  function ringNormal(ring: number[]): Vec3 {
    const points = ring.filter(index => placed[index]).map(index => pos[index])
    if (points.length < 3) return [0, 0, 1]
    const center = centroid(points)
    const normal = points.reduce<Vec3>(
      (sum, point, k) => add(sum, cross(sub(point, center), sub(points[(k + 1) % points.length], center))),
      [0, 0, 0]
    )
    const unit = normalize(normal)
    return Number.isFinite(unit[0]) ? unit : [0, 0, 1]
  }

  function placeRingAsPolygon(ring: number[]) {
    const size = ring.length
    const lengths = ring.map((index, k) => bondLength(index, ring[(k + 1) % size]))
    const unit = lengths.reduce((x, y) => x + y, 0) / size
    const planar = ringIsPlanar(ring)

    if (!planar && size === 6) {
      // 椅式：交替 z 偏移，键角取环己烷实测值 111.5°
      const theta = (111.5 * Math.PI) / 180
      const radiusSquared = (2 / 3) * unit * unit * (1 - Math.cos(theta))
      const radius = Math.sqrt(Math.max(radiusSquared, 0.04))
      const height = Math.sqrt(Math.max(unit * unit - radiusSquared, 0)) / 2
      ring.forEach((index, k) => {
        const phi = (k * Math.PI) / 3
        pos[index] = [radius * Math.cos(phi), radius * Math.sin(phi), (k % 2 === 0 ? 1 : -1) * height]
        placed[index] = true
      })
      return
    }

    const radius = unit / (2 * Math.sin(Math.PI / size))
    ring.forEach((index, k) => {
      const phi = (k * 2 * Math.PI) / size
      let z = 0
      if (!planar) {
        if (size === 5) z = k === 0 ? 0.42 : 0
        else if (size === 4) z = k % 2 === 0 ? 0.14 : -0.14
        else z = k % 2 === 0 ? 0.2 : -0.2
      }
      pos[index] = [radius * Math.cos(phi), radius * Math.sin(phi), z]
      placed[index] = true
    })
  }

  function placeRingFromEdge(ring: number[], edge: [number, number], planeNormal: Vec3 | null) {
    const size = ring.length
    const startIndex = ring.indexOf(edge[0])
    const forward = [...ring.slice(startIndex), ...ring.slice(0, startIndex)]
    const ordered = forward[1] === edge[1] ? forward : [forward[0], ...forward.slice(1).reverse()]

    const p1 = pos[ordered[0]]
    const p2 = pos[ordered[1]]
    const edgeVec = normalize(sub(p2, p1))
    const unit = (bondLength(ordered[0], ordered[1]) + Math.hypot(...sub(p2, p1))) / 2
    const normal: Vec3 =
      planeNormal && Math.hypot(...planeNormal) > 0.1 ? normalize(planeNormal) : [0, 0, 1]

    let inward = normalize(cross(normal, edgeVec))
    if (Math.hypot(...inward) < 0.1) inward = normalize(cross([0, 1, 0], edgeVec))

    // 把新环放到已放置部分的对侧
    const reference = nearestPlaced(pos[ordered[0]])
    if (reference && dot(sub(reference, midpoint(p1, p2)), inward) > 0) inward = scale(inward, -1)

    const apothem = unit / (2 * Math.tan(Math.PI / size))
    const center = add(midpoint(p1, p2), scale(inward, apothem))
    const base = sub(p1, center)
    const step = (2 * Math.PI) / size

    ordered.forEach((index, k) => {
      if (placed[index]) return
      pos[index] = add(center, rotateAxisAngle(base, normal, step * k))
      placed[index] = true
    })
  }

  function nearestPlaced(reference: Vec3): Vec3 | null {
    let best: Vec3 | null = null
    let bestDistance = Infinity
    for (let index = 0; index < n; index++) {
      if (!placed[index]) continue
      const d = distance(pos[index], reference)
      if (d > 0.1 && d < bestDistance) {
        bestDistance = d
        best = pos[index]
      }
    }
    return best
  }

  // ── 1. 环模板 ────────────────────────────────────────────
  for (const ring of [...rings].sort((a, b) => a.length - b.length)) {
    const placedCount = ring.filter(index => placed[index]).length
    if (placedCount === 0) {
      placeRingAsPolygon(ring)
      continue
    }
    if (placedCount < 2) continue

    const edge = findPlacedEdge(ring)
    if (!edge) continue
    const anchor = (ringOf.get(edge[0]) ?? []).find(
      other => other !== ring && other.filter(index => placed[index]).length === other.length
    )
    placeRingFromEdge(ring, edge, anchor ? ringNormal(anchor) : null)
  }

  function findPlacedEdge(ring: number[]): [number, number] | null {
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k]
      const b = ring[(k + 1) % ring.length]
      if (placed[a] && placed[b]) return [a, b]
    }
    return null
  }

  // ── 2. 生长其余原子 ──────────────────────────────────────
  function growFrom(seed: number, offset: Vec3) {
    if (!placed[seed]) {
      pos[seed] = offset
      placed[seed] = true
      const first = adjacency[seed][0]
      if (first !== undefined) {
        pos[first] = add(offset, [bondLength(seed, first), 0, 0])
        placed[first] = true
      }
    }

    const queue: number[] = []
    for (let index = 0; index < n; index++) if (placed[index]) queue.push(index)

    let guard = 0
    while (queue.length && guard++ < n * 6) {
      const center = queue.shift()!
      const pending = adjacency[center].filter(index => !placed[index])
      if (!pending.length) continue
      const template = templateFor(atoms[center], adjacency[center].length)
      const origin = pos[center]

      for (const target of pending) {
        if (placed[target]) continue
        const observed = adjacency[center].filter(index => placed[index]).map(index => normalize(sub(pos[index], origin)))
        const direction = chooseDirection(center, template, observed)
        pos[target] = add(origin, scale(direction, bondLength(center, target)))
        placed[target] = true
        queue.push(target)
      }
    }
  }

  function chooseDirection(center: number, template: Vec3[], observed: Vec3[]): Vec3 {
    const origin = pos[center]
    if (!observed.length) return template[0] ?? [1, 0, 0]

    let candidates: Vec3[]
    if (observed.length === 1) {
      // 只确定了一个方向：绕该轴在锥面上采样（键角由 θ 固定）
      const axis = observed[0]
      const theta = (idealAngle(atoms[center].element, atoms[center].hybrid, adjacency[center].length) * Math.PI) / 180
      const helper: Vec3 = Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]
      const u = normalize(cross(axis, helper))
      const w = normalize(cross(axis, u))
      candidates = []
      for (let k = 0; k < 36; k++) {
        const phi = (k * 2 * Math.PI) / 36
        candidates.push(
          normalize(
            add(scale(axis, Math.cos(theta)), scale(add(scale(u, Math.cos(phi)), scale(w, Math.sin(phi))), Math.sin(theta)))
          )
        )
      }
    } else {
      let best: { remaining: Vec3[]; error: number } | null = null
      for (const perm of permutations(template.length, Math.min(observed.length, template.length))) {
        const src = perm.map(index => template[index])
        const rotation = rotationFromPairs(src, observed)
        const error = src.reduce((sum, s, k) => sum + angleBetween(rotation(s), observed[k]), 0) / src.length
        if (!best || error < best.error) {
          const used = new Set(perm)
          const remaining = template.filter((_, index) => !used.has(index)).map(dir => rotation(dir))
          if (remaining.length) best = { remaining, error }
        }
      }
      candidates = best?.remaining ?? [normalize(scale(observed.reduce<Vec3>((sum, v) => add(sum, v), [0, 0, 0]), -1))]
    }

    const normal = planarReference(center)
    let bestDirection = candidates[0]
    let bestScore = Infinity

    for (const dir of candidates) {
      const probe = add(origin, scale(dir, 1.5))
      let score = 0
      for (let index = 0; index < n; index++) {
        if (!placed[index] || index === center) continue
        const d = distance(pos[index], probe)
        if (d < 2.5) score += (2.5 - d) ** 2
      }
      if (normal) score += 4 * dot(dir, normal) ** 2
      score -= torsionBonus(center, dir)
      if (score < bestScore) {
        bestScore = score
        bestDirection = dir
      }
    }
    return bestDirection
  }

  function planarReference(center: number): Vec3 | null {
    if (atoms[center].hybrid > 2) return null
    for (const ring of ringOf.get(center) ?? []) {
      if (ring.filter(index => placed[index]).length >= 3) return ringNormal(ring)
    }
    return null
  }

  function torsionBonus(center: number, dir: Vec3): number {
    const grandParent = adjacency[center].find(index => placed[index])
    if (grandParent === undefined) return 0
    const probe = add(pos[center], scale(dir, 1.5))
    const planar = atoms[center].hybrid === 2
    let bonus = 0
    for (const other of adjacency[grandParent]) {
      if (other === center || !placed[other]) continue
      const phi = dihedral(pos[other], pos[grandParent], pos[center], probe)
      bonus += planar ? 0.3 * Math.cos(2 * phi) : -0.3 * Math.cos(3 * phi)
    }
    return bonus
  }

  // 先处理已有环模板的片段，再补齐可能存在的无环片段
  growFrom(0, [0, 0, 0])
  for (let round = 0; round < 12; round++) {
    const seed = placed.findIndex(value => !value)
    if (seed < 0) break
    const box = placedPointBounds()
    growFrom(seed, [box.max[0] + 3.5, box.min[1], 0])
  }

  function placedPointBounds() {
    const min: Vec3 = [Infinity, Infinity, Infinity]
    const max: Vec3 = [-Infinity, -Infinity, -Infinity]
    for (let index = 0; index < n; index++) {
      if (!placed[index]) continue
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis], pos[index][axis])
        max[axis] = Math.max(max[axis], pos[index][axis])
      }
    }
    if (!Number.isFinite(min[0])) return { min: [0, 0, 0] as Vec3, max: [0, 0, 0] as Vec3 }
    return { min, max }
  }

  // 兜底：桥环/笼状分子里可能有原子没被生长到，先按键长粗放，再交给松弛收敛
  let fallbackAngle = 0.7
  for (let pass = 0; pass < n; pass++) {
    let changed = false
    for (let index = 0; index < n; index++) {
      if (placed[index]) continue
      const anchor = adjacency[index].find(neighbor => placed[neighbor])
      if (anchor === undefined) continue
      const dir: Vec3 = normalize([Math.cos(fallbackAngle), Math.sin(fallbackAngle), Math.cos(fallbackAngle * 2.3)])
      pos[index] = add(pos[anchor], scale(dir, bondLength(anchor, index)))
      placed[index] = true
      fallbackAngle += 2.399
      changed = true
    }
    if (!changed) break
  }

  // ── 3. 距离约束松弛 ──────────────────────────────────────
  const bondConstraints = bonds.map(bond => ({
    i: bond.a,
    j: bond.b,
    target: idealBondLength(atoms[bond.a].element, atoms[bond.b].element, bond.order),
  }))

  const angleConstraints: { i: number; j: number; target: number }[] = []
  for (let center = 0; center < n; center++) {
    const neighbors = adjacency[center]
    if (neighbors.length < 2) continue
    for (let x = 0; x < neighbors.length; x++) {
      for (let y = x + 1; y < neighbors.length; y++) {
        const i = neighbors[x]
        const j = neighbors[y]
        const shared = (ringOf.get(center) ?? []).find(ring => ring.includes(i) && ring.includes(j))
        let theta: number
        if (shared) {
          // 环内键角由环模板决定：平面环取多边形内角，非平面环交给模板与键长约束
          if (!ringIsPlanar(shared)) continue
          theta = (Math.PI * (shared.length - 2)) / shared.length
        } else {
          theta = (idealAngle(atoms[center].element, atoms[center].hybrid, neighbors.length) * Math.PI) / 180
        }
        const li = bondLength(center, i)
        const lj = bondLength(center, j)
        angleConstraints.push({
          i,
          j,
          target: Math.sqrt(Math.max(0.04, li * li + lj * lj - 2 * li * lj * Math.cos(theta))),
        })
      }
    }
  }

  const graphDistance = computeGraphDistances()
  const repulsion: { i: number; j: number; target: number }[] = []
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const topo = graphDistance[i][j]
      if (topo < 3) continue
      // 只当作「最小间距地板」：1-4 及以内本来就短，阈值必须留出余量，
      // 否则会把环和小分子硬撑开，反而破坏键长键角。
      const factor = topo === 3 ? 0.6 : topo === 4 ? 0.72 : 0.88
      const target = factor * (elementInfo(atoms[i].element).vdw + elementInfo(atoms[j].element).vdw)
      repulsion.push({ i, j, target })
    }
  }

  const planarRings = rings.filter(ringIsPlanar)

  for (let iter = 0; iter < 480; iter++) {
    applyConstraints(bondConstraints, 1)
    applyConstraints(angleConstraints, 0.6)
    applyConstraints(repulsion, 0.22, true)
    for (const ring of planarRings) flatten(ring, 0.85)

    let maxError = 0
    for (const c of bondConstraints) {
      maxError = Math.max(maxError, Math.abs(distance(pos[c.i], pos[c.j]) - c.target))
    }
    if (maxError < 0.015 && iter > 60) break
  }

  function applyConstraints(list: { i: number; j: number; target: number }[], weight: number, oneSided = false) {
    for (const c of list) {
      const delta = sub(pos[c.i], pos[c.j])
      const d = Math.hypot(...delta)
      if (oneSided && d >= c.target) continue
      if (d < 1e-6) {
        pos[c.i] = add(pos[c.i], [0.02, 0.01, 0])
        continue
      }
      const correction = ((d - c.target) / d) * 0.5 * weight * 0.8
      pos[c.i] = sub(pos[c.i], scale(delta, correction))
      pos[c.j] = add(pos[c.j], scale(delta, correction))
    }
  }

  function flatten(ring: number[], weight: number) {
    const points = ring.map(index => pos[index])
    const center = centroid(points)
    const normal = normalize(ringNormal(ring))
    if (!Number.isFinite(normal[0])) return
    for (const index of ring) {
      const offset = dot(sub(pos[index], center), normal)
      pos[index] = sub(pos[index], scale(normal, offset * weight))
    }
  }

  function computeGraphDistances(): number[][] {
    return Array.from({ length: n }, (_, source) => {
      const dist = new Array<number>(n).fill(99)
      dist[source] = 0
      const queue = [source]
      while (queue.length) {
        const current = queue.shift()!
        if (dist[current] >= 3) continue
        for (const next of adjacency[current]) {
          if (dist[next] > dist[current] + 1) {
            dist[next] = dist[current] + 1
            queue.push(next)
          }
        }
      }
      return dist
    })
  }

  // ── 4. 输出 ──────────────────────────────────────────────
  const center = centroid(pos)
  return {
    id: meta.id ?? 'generated',
    name: meta.name ?? graph.smiles,
    smiles: graph.smiles,
    formula: graph.formula,
    group: meta.group ?? 'advanced',
    tags: [],
    note: meta.note,
    atoms: atoms.map((atom, index) => ({
      element: atom.element,
      position: [
        round(pos[index][0] - center[0]),
        round(pos[index][1] - center[1]),
        round(pos[index][2] - center[2]),
      ] as Vec3,
    })),
    bonds: bonds.map<Bond3D>(bond => ({ a: bond.a, b: bond.b, order: bond.order })),
    origin: 'generated',
  }
}
