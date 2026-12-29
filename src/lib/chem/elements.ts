/**
 * 元素基础数据：CPK 配色、共价半径、范德华半径与中文名。
 * 数据为通用化学常识（CPK 配色、Pyykko 共价半径），不含第三方代码。
 */

export interface ElementInfo {
  symbol: string
  /** 中文名，用于教学标注 */
  name: string
  /** 原子序数 */
  z: number
  /** CPK 配色（浅色画布） */
  color: string
  /** CPK 配色微调（深色画布，保证碳/氢可见） */
  colorDark: string
  /** 共价半径（Å），用于估算键长与球棍半径 */
  covalent: number
  /** 范德华半径（Å） */
  vdw: number
}

const RAW: ElementInfo[] = [
  { symbol: 'H', name: '氢', z: 1, color: '#eef2f7', colorDark: '#dfe7f1', covalent: 0.31, vdw: 1.2 },
  { symbol: 'He', name: '氦', z: 2, color: '#d9fbff', colorDark: '#d9fbff', covalent: 0.28, vdw: 1.4 },
  { symbol: 'Li', name: '锂', z: 3, color: '#cc80ff', colorDark: '#cc80ff', covalent: 1.28, vdw: 1.82 },
  { symbol: 'B', name: '硼', z: 5, color: '#ffb5b5', colorDark: '#ffb5b5', covalent: 0.84, vdw: 1.92 },
  { symbol: 'C', name: '碳', z: 6, color: '#2f3742', colorDark: '#9aa8bb', covalent: 0.76, vdw: 1.7 },
  { symbol: 'N', name: '氮', z: 7, color: '#3050f8', colorDark: '#6b8cff', covalent: 0.71, vdw: 1.55 },
  { symbol: 'O', name: '氧', z: 8, color: '#ef4444', colorDark: '#ff5c5c', covalent: 0.66, vdw: 1.52 },
  { symbol: 'F', name: '氟', z: 9, color: '#4ade80', colorDark: '#5ce68f', covalent: 0.57, vdw: 1.47 },
  { symbol: 'Na', name: '钠', z: 11, color: '#ab5cf2', colorDark: '#ab5cf2', covalent: 1.66, vdw: 2.27 },
  { symbol: 'Mg', name: '镁', z: 12, color: '#8aff00', colorDark: '#8aff00', covalent: 1.41, vdw: 1.73 },
  { symbol: 'Al', name: '铝', z: 13, color: '#bfa6a6', colorDark: '#bfa6a6', covalent: 1.21, vdw: 1.84 },
  { symbol: 'Si', name: '硅', z: 14, color: '#f0c8a0', colorDark: '#f0c8a0', covalent: 1.11, vdw: 2.1 },
  { symbol: 'P', name: '磷', z: 15, color: '#ff8000', colorDark: '#ff9640', covalent: 1.07, vdw: 1.8 },
  { symbol: 'S', name: '硫', z: 16, color: '#d4b400', colorDark: '#e8c93a', covalent: 1.05, vdw: 1.8 },
  { symbol: 'Cl', name: '氯', z: 17, color: '#1fbf4f', colorDark: '#35d466', covalent: 1.02, vdw: 1.75 },
  { symbol: 'K', name: '钾', z: 19, color: '#8f40d4', colorDark: '#8f40d4', covalent: 2.03, vdw: 2.75 },
  { symbol: 'Ca', name: '钙', z: 20, color: '#3dff00', colorDark: '#3dff00', covalent: 1.76, vdw: 2.31 },
  { symbol: 'Fe', name: '铁', z: 26, color: '#e06633', colorDark: '#e06633', covalent: 1.32, vdw: 2.04 },
  { symbol: 'Cu', name: '铜', z: 29, color: '#c88033', colorDark: '#c88033', covalent: 1.32, vdw: 1.96 },
  { symbol: 'Zn', name: '锌', z: 30, color: '#7d80b0', colorDark: '#7d80b0', covalent: 1.22, vdw: 2.01 },
  { symbol: 'Br', name: '溴', z: 35, color: '#a62929', colorDark: '#d44444', covalent: 1.2, vdw: 1.85 },
  { symbol: 'I', name: '碘', z: 53, color: '#a020f0', colorDark: '#c060ff', covalent: 1.39, vdw: 1.98 },
]

const BY_SYMBOL = new Map(RAW.map(item => [item.symbol, item]))

const FALLBACK: ElementInfo = {
  symbol: 'X',
  name: '未知元素',
  z: 0,
  color: '#94a3b8',
  colorDark: '#94a3b8',
  covalent: 0.8,
  vdw: 1.7,
}

export function elementInfo(symbol: string): ElementInfo {
  return BY_SYMBOL.get(symbol) ?? { ...FALLBACK, symbol }
}

export function elementColor(symbol: string, theme: 'light' | 'dark'): string {
  const info = elementInfo(symbol)
  return theme === 'dark' ? info.colorDark : info.color
}

export const KNOWN_ELEMENTS = RAW
