import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Loader2, MousePointerClick, RotateCcw, RotateCw, Search, Tag } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { elementColor, elementInfo } from '@/lib/chem/elements'
import { buildConformationStudy } from '@/lib/chem/conformations'
import { GROUP_ORDER, LIBRARY, LIBRARY_BY_ID, resolveMolecule, searchMolecules } from '@/lib/chem/library'
import { GROUP_LABELS, type Molecule3D, type MoleculeGroup } from '@/lib/chem/types'
import { useThemeStore } from '@/store/themeStore'
import { ConformationPanel } from './ConformationPanel'

const Viewer3D = lazy(() => import('./MoleculeViewer3D'))

interface MoleculeExplorerProps {
  /** 外部请求加载的分子（名称或 SMILES），nonce 变化时生效 */
  request?: { query: string; nonce: number }
}

const DEFAULT_MOLECULE = LIBRARY_BY_ID.get('ethanol') ?? LIBRARY[0]

const EXAMPLE_QUERIES = ['苯', '甲烷', '环己烷', '葡萄糖', '阿司匹林', 'c1ccncc1']

export function MoleculeExplorer({ request }: MoleculeExplorerProps) {
  const theme = useThemeStore(state => state.theme)

  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<MoleculeGroup | 'all'>('all')
  const [molecule, setMolecule] = useState<Molecule3D>(DEFAULT_MOLECULE)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showHydrogens, setShowHydrogens] = useState(true)
  const [showLabels, setShowLabels] = useState(true)
  const [autoRotate, setAutoRotate] = useState(false)
  const [selectedAtom, setSelectedAtom] = useState<number | null>(null)
  const [resetNonce, setResetNonce] = useState(0)
  const lastNonce = useRef<number | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const load = useCallback((text: string) => {
    const result = resolveMolecule(text)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError('')
    setSelectedAtom(null)
    setMolecule(result.molecule)
    setNotice(
      result.fromLibrary
        ? ''
        : `「${text}」不在本地分子库中，已按 SMILES 即时生成近似构象（键长键角可信，扭转角未做能量优化）。`
    )
  }, [])

  useEffect(() => {
    if (!request) return
    // 仅响应 nonce 变化的外部加载请求，避免首次挂载就把搜索框预填成一个分子
    if (lastNonce.current === request.nonce) return
    lastNonce.current = request.nonce
    load(request.query)
    setQuery('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.nonce])

  const results = useMemo(() => searchMolecules(query, group), [query, group])

  // 乙烷 / 环己烷额外提供「构象切换 + 能量曲线」，其余分子只做静态查看
  const study = useMemo(() => buildConformationStudy(molecule), [molecule])

  // 构象坐标按分子缓存：换分子时自动回到该分子的默认构象，无需 effect 里 setState
  const [conformation, setConformation] = useState<{ id: string; value: number } | null>(null)
  const conformationValue =
    study && conformation?.id === study.id ? conformation.value : (study?.defaultValue ?? 0)
  const setConformationValue = useCallback(
    (value: number) => setConformation(study ? { id: study.id, value } : null),
    [study]
  )

  const displayAtoms = useMemo(
    () => (study ? study.geometryAt(conformationValue) : molecule.atoms),
    [study, conformationValue, molecule]
  )

  // 切换分子后把列表里的当前项滚动到可见区域（只滚列表本身，不带动整页）
  useEffect(() => {
    const container = listRef.current
    const node = container?.querySelector('[data-active="true"]')
    if (!container || !(node instanceof HTMLElement)) return
    const containerRect = container.getBoundingClientRect()
    const nodeRect = node.getBoundingClientRect()
    if (nodeRect.top < containerRect.top) container.scrollTop += nodeRect.top - containerRect.top
    else if (nodeRect.bottom > containerRect.bottom) container.scrollTop += nodeRect.bottom - containerRect.bottom
  }, [molecule.id])

  const elements = useMemo(() => {
    const counts = new Map<string, number>()
    for (const atom of molecule.atoms) {
      if (!showHydrogens && atom.element === 'H') continue
      counts.set(atom.element, (counts.get(atom.element) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [molecule, showHydrogens])

  const atomDetail = useMemo(() => {
    if (selectedAtom === null) return null
    const atom = displayAtoms[selectedAtom]
    if (!atom) return null
    const bonds = molecule.bonds
      .filter(bond => bond.a === selectedAtom || bond.b === selectedAtom)
      .map(bond => {
        const otherIndex = bond.a === selectedAtom ? bond.b : bond.a
        const other = displayAtoms[otherIndex]
        const dx = atom.position[0] - other.position[0]
        const dy = atom.position[1] - other.position[1]
        const dz = atom.position[2] - other.position[2]
        return {
          index: otherIndex,
          element: other.element,
          order: bond.order,
          length: Math.hypot(dx, dy, dz),
        }
      })
      .sort((a, b) => a.length - b.length)
    return { index: selectedAtom, element: atom.element, info: elementInfo(atom.element), bonds }
  }, [molecule, displayAtoms, selectedAtom])

  const heavyAtoms = molecule.atoms.filter(atom => atom.element !== 'H').length

  return (
    <div className="grid gap-4 lg:grid-cols-[264px_minmax(0,1fr)]">
      {/* 分子列表 */}
      <aside className="rounded-xl border border-border bg-card p-4">
        <form
          onSubmit={event => {
            event.preventDefault()
            if (query.trim()) load(query)
          }}
        >
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="名称或 SMILES"
              className="h-9 pl-8 text-[13px]"
              aria-label="按名称或 SMILES 搜索分子"
            />
          </div>
          <Button type="submit" className="mt-2 h-9 w-full text-[13.5px]" disabled={!query.trim()}>
            加载分子
          </Button>
        </form>

        <div className="mt-3 flex flex-wrap gap-1">
          {(['all', ...GROUP_ORDER] as const).map(key => (
            <button
              key={key}
              type="button"
              onClick={() => setGroup(key)}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[12px] transition-colors',
                group === key
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
              )}
            >
              {key === 'all' ? '全部' : GROUP_LABELS[key]}
            </button>
          ))}
        </div>

        <div ref={listRef} className="mt-2 max-h-[360px] space-y-0.5 overflow-y-auto pr-1">
          {results.length === 0 && (
            <p className="px-1 py-3 text-[12.5px] leading-[1.7] text-muted-foreground">
              本地库未命中。可直接点「加载分子」，按 SMILES 即时生成 3D 构象。
            </p>
          )}
          {results.map(item => {
            const active = item.id === molecule.id
            return (
              <button
                key={item.id}
                type="button"
                data-active={active}
                onClick={() => {
                  setMolecule(item)
                  setSelectedAtom(null)
                  setError('')
                  setNotice('')
                }}
                className={cn(
                  'flex w-full items-baseline gap-2 rounded-md px-2 py-2 text-left text-[13px] transition-colors',
                  active ? 'bg-primary/10 font-medium text-primary-deep' : 'text-foreground hover:bg-secondary/60'
                )}
              >
                <span className="truncate">{item.name}</span>
                <span className="ml-auto shrink-0 font-mono text-[11.5px] text-muted-foreground">{item.formula}</span>
              </button>
            )
          })}
        </div>

        <p className="mt-2 border-t border-border/70 pt-2 text-[11.5px] leading-[1.7] text-muted-foreground">
          示例：{EXAMPLE_QUERIES.join(' · ')}
        </p>
      </aside>

      {/* 3D 视图 */}
      <div className="min-w-0 space-y-3">
        <div
          className="relative h-[420px] overflow-hidden rounded-xl border border-border sm:h-[480px]"
          style={{
            background:
              theme === 'dark'
                ? 'radial-gradient(circle at 50% 28%, #1e293b 0%, #0b1220 72%)'
                : 'radial-gradient(circle at 50% 28%, #ffffff 0%, #eef2f7 72%)',
          }}
        >
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center gap-2 text-[13px] text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                正在加载 3D 渲染引擎…
              </div>
            }
          >
            <Viewer3D
              molecule={molecule}
              atoms={displayAtoms}
              theme={theme}
              showHydrogens={showHydrogens}
              showLabels={showLabels}
              autoRotate={autoRotate}
              selectedAtom={selectedAtom}
              onSelectAtom={setSelectedAtom}
              resetNonce={resetNonce}
            />
          </Suspense>
          <div className="pointer-events-none absolute bottom-2 left-3 rounded-full bg-background/80 px-2 py-0.5 text-[11.5px] text-muted-foreground">
            拖动旋转 · 滚轮缩放 · 点击原子查看信息
          </div>
        </div>

        {/* 工具栏 */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'h', label: '氢原子', icon: Box, active: showHydrogens, onClick: () => setShowHydrogens(v => !v) },
            { key: 'label', label: '元素标签', icon: Tag, active: showLabels, onClick: () => setShowLabels(v => !v) },
            { key: 'rotate', label: '自动旋转', icon: RotateCw, active: autoRotate, onClick: () => setAutoRotate(v => !v) },
          ].map(control => {
            const Icon = control.icon
            return (
              <button
                key={control.key}
                type="button"
                aria-pressed={control.active}
                onClick={control.onClick}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors',
                  control.active
                    ? 'border-primary/40 bg-primary/[0.08] text-primary-deep'
                    : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {control.label}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setResetNonce(value => value + 1)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重置视角
          </button>
        </div>

        {study && (
          <ConformationPanel study={study} value={conformationValue} onChange={setConformationValue} />
        )}

        {/* 分子信息 */}
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-heading text-[17px] font-semibold">{molecule.name}</h3>
            {molecule.nameEn && <span className="text-[12px] text-muted-foreground">{molecule.nameEn}</span>}
            <Badge variant="secondary" className="text-[11.5px]">
              {molecule.formula}
            </Badge>
            {molecule.group && (
              <Badge variant="outline" className="text-[11.5px]">
                {GROUP_LABELS[molecule.group]}
              </Badge>
            )}
            <Badge
              variant="outline"
              className={cn(
                'ml-auto text-[11.5px]',
                molecule.origin === 'library' ? 'border-jade/50 text-jade' : 'border-primary/40 text-primary-deep'
              )}
            >
              {molecule.origin === 'library' ? 'RDKit 力场优化构象' : 'SMILES 即时生成'}
            </Badge>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[12px] text-muted-foreground">
            <span>SMILES: {molecule.smiles}</span>
            <span>重原子 {heavyAtoms}</span>
            <span>原子 {molecule.atoms.length}</span>
            <span>键 {molecule.bonds.length}</span>
            {molecule.mass ? <span>M = {molecule.mass}</span> : null}
          </div>

          {molecule.note && (
            <p className="mt-2.5 text-[13.5px] leading-[1.75] text-muted-foreground">{molecule.note}</p>
          )}

          <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/70 pt-3">
            <span className="text-[11.5px] font-medium tracking-wide text-muted-foreground">元素配色</span>
            {elements.map(([symbol, count]) => (
              <span key={symbol} className="flex items-center gap-1 text-[12px] text-muted-foreground">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full ring-1 ring-slate-400/60"
                  style={{ backgroundColor: elementColor(symbol, theme) }}
                />
                {symbol} · {elementInfo(symbol).name} ×{count}
              </span>
            ))}
          </div>

          {atomDetail ? (
            <div className="mt-3 rounded-lg border border-primary/30 bg-primary/[0.04] p-3.5 text-[13px]">
              <div className="flex flex-wrap items-center gap-2">
                <MousePointerClick className="h-3.5 w-3.5 text-primary-deep" />
                <span className="font-semibold text-primary-deep">原子 #{atomDetail.index}</span>
                <span>
                  {atomDetail.element} · {atomDetail.info.name}
                </span>
                <span className="text-muted-foreground">原子序数 {atomDetail.info.z || '—'}</span>
                <button
                  type="button"
                  onClick={() => setSelectedAtom(null)}
                  className="ml-auto text-[12px] text-muted-foreground hover:text-foreground"
                >
                  取消选中
                </button>
              </div>
              <div className="mt-2 grid gap-1 sm:grid-cols-2">
                {atomDetail.bonds.map(bond => (
                  <div key={bond.index} className="flex items-center justify-between gap-2 rounded bg-card px-2 py-1">
                    <span>
                      {atomDetail.element}
                      <span className="text-muted-foreground">
                        {bond.order >= 3 ? '≡' : bond.order >= 2 ? '=' : '–'}
                      </span>
                      {bond.element}
                    </span>
                    <span className="font-mono text-[12px] text-muted-foreground">{bond.length.toFixed(2)} Å</span>
                  </div>
                ))}
                {atomDetail.bonds.length === 0 && (
                  <span className="text-muted-foreground">该原子没有成键（单原子片段）</span>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-[12.5px] leading-[1.7] text-muted-foreground">
              提示：点击任意原子可查看它的成键元素、键级与键长，方便课堂上现场标注。
            </p>
          )}

          {notice && (
            <p className="mt-3 rounded-lg border border-primary/30 bg-primary/[0.05] px-3 py-2 text-[12.5px] leading-[1.7] text-primary-deep">
              {notice}
            </p>
          )}
          {error && (
            <p className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-[12.5px] leading-[1.7] text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default MoleculeExplorer
