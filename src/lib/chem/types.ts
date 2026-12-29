/** 3D 分子数据结构：前端所有渲染组件只依赖这几个类型。 */

export interface Atom3D {
  element: string
  /** 单位 Å，已按质心平移到原点 */
  position: [number, number, number]
}

export interface Bond3D {
  a: number
  b: number
  /** 1 单键、1.5 芳香键、2 双键、3 三键 */
  order: number
}

export interface Molecule3D {
  id: string
  name: string
  nameEn?: string
  aliases?: string[]
  smiles: string
  canonicalSmiles?: string
  formula: string
  /** 相对分子质量（库内分子由 RDKit 计算） */
  mass?: number
  group: MoleculeGroup
  tags: string[]
  /** 教学备注 */
  note?: string
  atoms: Atom3D[]
  bonds: Bond3D[]
  /** library = 预生成 RDKit 构象；generated = 浏览器内即时生成 */
  origin: 'library' | 'generated'
}

export type MoleculeGroup = 'basic' | 'organic' | 'advanced'

export const GROUP_LABELS: Record<MoleculeGroup, string> = {
  basic: '基础',
  organic: '有机',
  advanced: '进阶',
}
