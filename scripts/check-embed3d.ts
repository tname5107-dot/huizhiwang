/**
 * 几何自检：把一批教学 SMILES 跑一遍浏览器内的构象生成，检查键长/键角/平面性是否合理。
 * 运行：server\node_modules\.bin\tsx scripts/check-embed3d.ts
 */

import { embedMolecule3D } from '../src/lib/chem/embed'
import { parseSmiles } from '../src/lib/chem/smiles'

type Vec3 = [number, number, number]

const CASES = [
  'C',
  'O',
  'N',
  'N#N',
  'O=C=O',
  'C=C',
  'C#C',
  'CCO',
  'CC(=O)O',
  'COC',
  'CC(C)=O',
  'NC(N)=O',
  'O=S=O',
  'OS(=O)(=O)O',
  'O[N+](=O)[O-]',
  'C1CCCCC1',
  'C1CCCC1',
  'C1CCC=CC1',
  'c1ccccc1',
  'Cc1ccccc1',
  'c1ccc2ccccc2c1',
  'c1ccc2cc3ccccc3cc2c1',
  'c1ccncc1',
  'c1cc[nH]c1',
  'c1ccoc1',
  'c1ccsc1',
  'OC[C@H]1OC(O)[C@H](O)[C@@H](O)[C@@H]1O',
  'CN1C=NC2=C1C(=O)N(C(=O)N2C)C',
  'CC(=O)Oc1ccccc1C(=O)O',
  'CC(C)Cc1ccc(cc1)C(C)C(=O)O',
  'C1C2CC3CC1CC(C2)C3',
  'CC1(C2CCC1(C(=O)C2)C)C',
  'CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O',
  'NCC(=O)O',
  'C[C@@H](N)C(=O)O',
  'OCC(O)CO',
  'OC[C@H](O)[C@H]1OC(=O)C(O)=C1O',
  'CN1C=NC2=C1N=CN=C2N',
  'Nc1ccccc1',
  'O=[N+]([O-])c1ccccc1',
]

function vec(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
function len(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2])
}
function angle(a: Vec3, b: Vec3, c: Vec3): number {
  const u = vec(a, b)
  const w = vec(c, b)
  const cos = (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / ((len(u) * len(w)) || 1)
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI
}

let failures = 0

for (const smiles of CASES) {
  try {
    const graph = parseSmiles(smiles)
    const started = Date.now()
    const molecule = embedMolecule3D(graph)
    const elapsed = Date.now() - started
    const positions = molecule.atoms.map(atom => atom.position)

    let minBond = Infinity
    let maxBond = 0
    for (const bond of molecule.bonds) {
      const d = len(vec(positions[bond.a], positions[bond.b]))
      minBond = Math.min(minBond, d)
      maxBond = Math.max(maxBond, d)
    }

    // 非键最小距离（拓扑距离 ≥ 4 的原子对）
    const adjacency: number[][] = Array.from({ length: molecule.atoms.length }, () => [])
    for (const bond of molecule.bonds) {
      adjacency[bond.a].push(bond.b)
      adjacency[bond.b].push(bond.a)
    }
    const distances = adjacency.map((_, source) => {
      const dist = new Array<number>(molecule.atoms.length).fill(99)
      dist[source] = 0
      const queue = [source]
      while (queue.length) {
        const current = queue.shift()!
        for (const next of adjacency[current]) {
          if (dist[next] > dist[current] + 1) {
            dist[next] = dist[current] + 1
            queue.push(next)
          }
        }
      }
      return dist
    })
    let minNonBond = Infinity
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        if (distances[i][j] < 4) continue
        minNonBond = Math.min(minNonBond, len(vec(positions[i], positions[j])))
      }
    }

    // 芳香环平面性
    let maxRingDeviation = 0
    for (const ring of graph.rings) {
      if (ring.some(index => graph.atoms[index].hybridization > 2)) continue
      if (ring.length < 5 || ring.length > 7) continue
      const points = ring.map(index => positions[index])
      const centroid: Vec3 = [
        points.reduce((s, p) => s + p[0], 0) / points.length,
        points.reduce((s, p) => s + p[1], 0) / points.length,
        points.reduce((s, p) => s + p[2], 0) / points.length,
      ]
      // 简易法向：前三个点叉乘
      const n: Vec3 = [
        (points[1][1] - points[0][1]) * (points[2][2] - points[0][2]) - (points[1][2] - points[0][2]) * (points[2][1] - points[0][1]),
        (points[1][2] - points[0][2]) * (points[2][0] - points[0][0]) - (points[1][0] - points[0][0]) * (points[2][2] - points[0][2]),
        (points[1][0] - points[0][0]) * (points[2][1] - points[0][1]) - (points[1][1] - points[0][1]) * (points[2][0] - points[0][0]),
      ]
      const unit = unit3(n as Vec3)
      for (const p of points) {
        const d = vec(p, centroid)
        maxRingDeviation = Math.max(maxRingDeviation, Math.abs(d[0] * unit[0] + d[1] * unit[1] + d[2] * unit[2]))
      }
    }

    const problems: string[] = []
    if (!Number.isFinite(minBond) || minBond < 0.85) problems.push(`键长过短 ${minBond.toFixed(2)}`)
    if (maxBond > 1.85) problems.push(`键长过长 ${maxBond.toFixed(2)}`)
    if (molecule.atoms.some(atom => atom.position.some(value => !Number.isFinite(value)))) problems.push('存在 NaN 坐标')
    if (minNonBond < 1.6) problems.push(`原子重叠 ${minNonBond.toFixed(2)}Å`)
    if (maxRingDeviation > 0.25) problems.push(`芳环不共面 ${maxRingDeviation.toFixed(2)}Å`)

    if (problems.length) failures++
    console.log(
      [
        problems.length ? 'FAIL' : ' ok ',
        smiles.padEnd(34).slice(0, 34),
        molecule.formula.padEnd(10),
        `n=${String(molecule.atoms.length).padStart(3)}`,
        `键长 ${minBond.toFixed(2)}-${maxBond.toFixed(2)}`,
        `非键 ${Number.isFinite(minNonBond) ? minNonBond.toFixed(2) : '—'}`,
        `平面 ${maxRingDeviation.toFixed(2)}`,
        `${elapsed}ms`,
        problems.join('; '),
      ].join('  ')
    )
  } catch (error) {
    failures++
    console.log('ERR ', smiles, (error as Error).message)
  }
}

function unit3(v: Vec3): Vec3 {
  const l = len(v) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

// 关键键角抽查
function checkAngle(smiles: string, triple: [number, number, number], expected: number, tolerance: number) {
  const molecule = embedMolecule3D(parseSmiles(smiles))
  const [a, b, c] = triple
  const value = angle(molecule.atoms[a].position, molecule.atoms[b].position, molecule.atoms[c].position)
  const ok = Math.abs(value - expected) <= tolerance
  if (!ok) failures++
  console.log(`${ok ? ' ok ' : 'FAIL'} 键角 ${smiles} [${triple}] = ${value.toFixed(1)}°（期望 ${expected}±${tolerance}）`)
}

console.log('\n── 键角抽查 ──')
checkAngle('C', [1, 0, 2], 109.47, 3)
checkAngle('O', [1, 0, 2], 104.5, 4)
checkAngle('N', [1, 0, 2], 107, 4)
checkAngle('C=C', [2, 0, 3], 120, 3)
checkAngle('O=C=O', [0, 1, 2], 180, 3)
checkAngle('c1ccccc1', [5, 0, 1], 120, 2)
checkAngle('c1ccoc1', [1, 0, 4], 108, 3)

console.log(`\n失败项：${failures}`)
