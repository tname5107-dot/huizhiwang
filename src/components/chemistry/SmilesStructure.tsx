import { useEffect, useRef, useState } from 'react'
import SmilesDrawer from 'smiles-drawer'
import { cn } from '@/lib/utils'

interface SmilesStructureProps {
  /** SMILES 是结构式的唯一真源，例：`CCO`（乙醇）、`c1ccccc1`（苯） */
  smiles: string
  width?: number
  height?: number
  theme?: 'light' | 'dark'
  /** 结构式下方的说明文字 */
  caption?: string
  className?: string
}

/**
 * 结构式渲染组件：前端先用 SmilesDrawer 兜底，后续可替换为服务端 RDKit 出图，
 * 调用方只传 SMILES，渲染实现可替换。
 */
export function SmilesStructure({
  smiles,
  width = 260,
  height = 180,
  theme = 'light',
  caption,
  className,
}: SmilesStructureProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [failedSmiles, setFailedSmiles] = useState<string | null>(null)
  const error = failedSmiles === smiles ? '结构式解析失败' : ''

  useEffect(() => {
    const container = containerRef.current
    if (!container || !smiles.trim()) return

    container.innerHTML = ''

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    svg.setAttribute('width', '100%')
    svg.setAttribute('height', '100%')
    container.appendChild(svg)

    try {
      SmilesDrawer.parse(
        smiles.trim(),
        (tree) => {
          const drawer = new SmilesDrawer.SvgDrawer({
            width,
            height,
            padding: 12,
            bondThickness: 1.1,
            bondLength: 30,
            fontSizeLarge: 10,
            fontSizeSmall: 7,
            explicitHydrogens: true,
            terminalCarbons: false,
            compactDrawing: false,
          })
          drawer.draw(tree, svg, theme, false)
        },
        (err) => {
          console.error('[chem] SMILES 解析失败:', smiles, err)
          setFailedSmiles(smiles)
        }
      )
    } catch (err) {
      console.error('[chem] SMILES 渲染异常:', smiles, err)
      setFailedSmiles(smiles)
    }
  }, [smiles, width, height, theme])

  return (
    <figure className={cn('flex flex-col items-center gap-1.5', className)}>
      <div
        className={cn(
          'relative w-full rounded-lg border overflow-hidden',
          theme === 'dark' ? 'bg-slate-900 border-slate-700' : 'bg-white border-border'
        )}
        style={{ aspectRatio: `${width} / ${height}`, maxWidth: width }}
      >
        <div ref={containerRef} className="w-full h-full" />
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 text-xs text-muted-foreground">
            {error}
          </div>
        )}
      </div>
      <figcaption className="text-[11px] text-muted-foreground font-mono break-all text-center">
        {caption ?? smiles}
      </figcaption>
    </figure>
  )
}
