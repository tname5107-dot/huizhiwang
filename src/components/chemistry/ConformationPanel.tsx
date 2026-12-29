import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { describeConformer, type ConformationStudy } from '@/lib/chem/conformations'

const CHART = { width: 380, height: 132, left: 40, right: 12, top: 16, bottom: 30 }

export interface ConformationPanelProps {
  study: ConformationStudy
  value: number
  onChange: (value: number) => void
}

export function ConformationPanel({ study, value, onChange }: ConformationPanelProps) {
  const [playing, setPlaying] = useState(false)
  const valueRef = useRef(value)

  useEffect(() => {
    valueRef.current = value
  }, [value])

  const energy = study.energyAt(value)
  const conformer = describeConformer(study, value)
  const { min, max } = study.range

  // 同一构象可能在 0–360° 内重复出现，预设按钮按名称去重
  const presets = useMemo(
    () => study.stops.filter((stop, index, list) => list.findIndex(item => item.label === stop.label) === index),
    [study]
  )

  const { toX, toY, baseY, line, area } = useMemo(() => {
    const plotWidth = CHART.width - CHART.left - CHART.right
    const plotHeight = CHART.height - CHART.top - CHART.bottom
    const toX = (input: number) => CHART.left + ((input - min) / (max - min)) * plotWidth
    const toY = (input: number) => CHART.height - CHART.bottom - (Math.max(0, Math.min(input, study.ceiling)) / study.ceiling) * plotHeight
    const baseline = CHART.height - CHART.bottom

    const steps = 180
    const points: string[] = []
    for (let i = 0; i <= steps; i++) {
      const sample = min + ((max - min) * i) / steps
      points.push(`${i === 0 ? 'M' : 'L'}${toX(sample).toFixed(1)} ${toY(study.energyAt(sample)).toFixed(1)}`)
    }
    const linePath = points.join(' ')
    const areaPath = `M${toX(min).toFixed(1)} ${baseline} ${points
      .map(point => point.replace(/^[ML]/, 'L'))
      .join(' ')} L${toX(max).toFixed(1)} ${baseline} Z`

    return { toX, toY, baseY: baseline, line: linePath, area: areaPath }
  }, [study, min, max])

  // 播放：让构象坐标匀速扫过整段区间，曲线游标同步移动
  useEffect(() => {
    if (!playing) return
    const span = max - min
    const speed = span / 6000
    let frame = 0
    let last = performance.now()
    let current = valueRef.current

    const tick = (now: number) => {
      current += speed * (now - last)
      last = now
      if (current > max) current = min
      onChange(Math.round(current))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, min, max, onChange])

  const yTicks = [0, study.ceiling / 2, study.ceiling]
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map(ratio => min + (max - min) * ratio)

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-heading text-[15.5px] font-semibold">{study.title}</h3>
        <span
          className={cn(
            'rounded-full border px-2 py-0.5 text-[11.5px]',
            conformer.exact ? 'border-jade/50 bg-jade/10 text-jade' : 'border-primary/40 bg-primary/[0.06] text-primary-deep'
          )}
        >
          {conformer.label}
        </span>
        <span className="ml-auto font-mono text-[12px] text-muted-foreground">
          ΔE = {energy.toFixed(1)} kJ·mol⁻¹
        </span>
      </div>

      <svg
        viewBox={`0 0 ${CHART.width} ${CHART.height}`}
        className="mt-2 h-auto w-full select-none"
        role="img"
        aria-label={`${study.coordinate}与相对能量的关系曲线`}
      >
        {yTicks.map(tick => (
          <g key={`y-${tick}`}>
            <line
              x1={CHART.left}
              x2={CHART.width - CHART.right}
              y1={toY(tick)}
              y2={toY(tick)}
              stroke="currentColor"
              strokeWidth={0.6}
              strokeDasharray="3 3"
              className="text-border"
            />
            <text
              x={CHART.left - 4}
              y={toY(tick) + 2.5}
              fontSize={7.5}
              textAnchor="end"
              fill="currentColor"
              className="text-muted-foreground"
            >
              {tick}
            </text>
          </g>
        ))}

        <path d={area} fill="currentColor" className="text-primary/10" />
        <path d={line} fill="none" stroke="currentColor" strokeWidth={1.6} className="text-primary" strokeLinejoin="round" />

        {study.stops.map(stop => (
          <circle
            key={`stop-${stop.value}`}
            cx={toX(stop.value)}
            cy={toY(stop.energy)}
            r={2.2}
            fill="currentColor"
            className={stop.kind === 'min' ? 'text-jade' : 'text-muted-foreground'}
          />
        ))}

        {presets.map(stop => {
          const anchor = stop.value === min ? 'start' : stop.value === max ? 'end' : 'middle'
          return (
            <text
              key={`label-${stop.value}`}
              x={toX(stop.value)}
              y={stop.kind === 'min' ? toY(stop.energy) + 10 : toY(stop.energy) - 5}
              fontSize={7.5}
              textAnchor={anchor}
              fill="currentColor"
              className={stop.kind === 'min' ? 'text-jade' : 'text-muted-foreground'}
            >
              {stop.label}
            </text>
          )
        })}

        <line
          x1={toX(value)}
          x2={toX(value)}
          y1={CHART.top - 4}
          y2={baseY}
          stroke="currentColor"
          strokeWidth={0.8}
          strokeDasharray="3 2"
          className="text-primary/70"
        />
        <circle cx={toX(value)} cy={toY(energy)} r={3.6} fill="currentColor" stroke="white" strokeWidth={1.2} className="text-primary" />

        {xTicks.map(tick => (
          <text
            key={`x-${tick}`}
            x={toX(tick)}
            y={CHART.height - 6}
            fontSize={7.5}
            textAnchor={tick === min ? 'start' : tick === max ? 'end' : 'middle'}
            fill="currentColor"
            className="text-muted-foreground"
          >
            {Math.round(tick)}
          </text>
        ))}
      </svg>

      <p className="text-[12px] text-muted-foreground">
        横轴：{study.coordinate} / {study.unit}
        <span className="mx-2 text-border">|</span>
        纵轴：相对能量 / kJ·mol⁻¹
      </p>

      <div className="mt-1 flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={study.range.step}
          value={value}
          aria-label={`${study.coordinate}（${study.unit}）`}
          onChange={event => onChange(Number(event.target.value))}
          className="h-1.5 w-full cursor-pointer accent-primary"
        />
        <span className="w-14 shrink-0 text-right font-mono text-[12px] text-muted-foreground">
          {Math.round(value)}
          {study.unit}
        </span>
        <Button variant={playing ? 'outline' : 'ghost'} size="sm" onClick={() => setPlaying(value => !value)}>
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? '暂停' : '播放'}
        </Button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1">
        {presets.map(stop => {
          const active = conformer.exact && conformer.stop.label === stop.label
          return (
            <button
              key={`preset-${stop.value}`}
              type="button"
              onClick={() => onChange(stop.value)}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[12px] transition-colors',
                active
                  ? 'border-primary bg-primary/10 text-primary-deep'
                  : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
              )}
            >
              {stop.label} · {stop.energy} kJ
            </button>
          )
        })}
      </div>

      <div className="mt-3 space-y-1 border-t border-border/70 pt-2.5 text-[11.5px] leading-[1.8] text-muted-foreground">
        <p>
          能量数据：
          <a href={study.source.url} target="_blank" rel="noreferrer" className="text-primary-deep hover:underline">
            {study.source.title}
          </a>
          ，{study.source.chapter}：
          {study.source.rows.map(row => `${row.label} ${row.value}`).join('；')}。
        </p>
        <p>{study.geometryNote}</p>
      </div>
    </div>
  )
}

export default ConformationPanel
