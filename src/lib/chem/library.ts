/**
 * 教学分子库：数据来自 scripts/generate-molecules-3d.py（RDKit ETKDGv3 + MMFF94s 预生成），
 * 前端只查表，不需要化学运行时。查不到时再走浏览器内的 SMILES 即时构象。
 */

import rawLibrary from '../../data/molecules3d.json'
import { embedMolecule3D } from './embed'
import { parseSmiles } from './smiles'
import type { Molecule3D, MoleculeGroup } from './types'

interface RawMolecule {
  id: string
  name: string
  nameEn: string
  aliases: string[]
  smiles: string
  canonicalSmiles: string
  formula: string
  mass: number
  group: string
  tags: string[]
  note: string
  atoms: { e: string; p: [number, number, number] }[]
  bonds: [number, number, number][]
}

export const LIBRARY: Molecule3D[] = (rawLibrary.molecules as RawMolecule[]).map(item => ({
  id: item.id,
  name: item.name,
  nameEn: item.nameEn,
  aliases: item.aliases ?? [],
  smiles: item.smiles,
  canonicalSmiles: item.canonicalSmiles,
  formula: item.formula,
  mass: item.mass,
  group: item.group as MoleculeGroup,
  tags: item.tags ?? [],
  note: item.note,
  atoms: item.atoms.map(atom => ({ element: atom.e, position: atom.p })),
  bonds: item.bonds.map(([a, b, order]) => ({ a, b, order })),
  origin: 'library' as const,
}))

export const GROUP_ORDER: MoleculeGroup[] = ['basic', 'organic', 'advanced']

export const LIBRARY_BY_ID = new Map(LIBRARY.map(item => [item.id, item]))

const normalise = (value: string) => value.trim().toLowerCase()

const SEARCH_INDEX = LIBRARY.map(item => ({
  id: item.id,
  text: [item.id, item.name, item.nameEn, ...(item.aliases ?? []), item.smiles, item.canonicalSmiles, item.formula, ...(item.tags ?? [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase(),
}))

/** 分子列表搜索：名称、别名、SMILES、分子式与标签都参与匹配 */
export function searchMolecules(query: string, group: MoleculeGroup | 'all' = 'all'): Molecule3D[] {
  const keyword = normalise(query)
  return LIBRARY.filter((item, index) => {
    if (group !== 'all' && item.group !== group) return false
    if (!keyword) return true
    return SEARCH_INDEX[index].text.includes(keyword)
  })
}

/** 精确命中：id / 中文名 / 英文名 / 别名 / SMILES（含规范化 SMILES） */
export function findMolecule(query: string): Molecule3D | undefined {
  const keyword = normalise(query)
  if (!keyword) return undefined
  return LIBRARY.find(item => {
    const keys = [item.id, item.name, item.nameEn ?? '', ...(item.aliases ?? []), item.smiles, item.canonicalSmiles ?? '']
    return keys.some(key => key && normalise(key) === keyword)
  })
}

export type ResolveResult =
  | { ok: true; molecule: Molecule3D; fromLibrary: boolean }
  | { ok: false; error: string }

/**
 * 「按名称或 SMILES 加载」：先查库（快、构象由力场优化），
 * 未收录时把输入当 SMILES 现场生成近似构象。
 */
export function resolveMolecule(query: string): ResolveResult {
  const text = query.trim()
  if (!text) return { ok: false, error: '请输入分子名称或 SMILES' }

  const libraryHit = findMolecule(text)
  if (libraryHit) return { ok: true, molecule: libraryHit, fromLibrary: true }

  try {
    const graph = parseSmiles(text)
    const molecule = embedMolecule3D(graph, { id: `generated:${text}`, name: text, note: '由 SMILES 即时生成' })
    return { ok: true, molecule, fromLibrary: false }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return {
      ok: false,
      error: `「${text}」既不在本地分子库中，也无法按 SMILES 解析（${reason}）。可尝试形如 CCO、c1ccccc1 的 SMILES。`,
    }
  }
}
