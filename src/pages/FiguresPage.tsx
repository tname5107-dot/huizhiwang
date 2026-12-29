import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { FigureCard } from '@/components/figures/FigureCard'
import { HallOfFameEarth } from '@/components/figures/HallOfFameEarth'
import { EmptyState, ErrorRetry } from '@/components/common'
import { BrushRevealHeading } from '@/animations'
import { cn } from '@/lib/utils'
import { FIGURE_FIELD_FILTERS } from '@/types'
import type { Figure } from '@/types'
import { Cpu, Loader2, Hexagon, Globe } from 'lucide-react'

// ── Page component ─────────────────────────────────────────────────
export function FiguresPage() {
  const [figures, setFigures] = useState<Figure[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeField, setActiveField] = useState('全部')
  const [retryKey, setRetryKey] = useState(0)
  const [showGlobe] = useState(true)
  const navigate = useNavigate()

  const loadFigures = useCallback(() => {
    setLoading(true)
    setError('')
    const params = new URLSearchParams()
    if (activeField !== '全部') {
      params.set('field', activeField)
    }
    fetch(`/api/figures?${params.toString()}`)
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(data => setFigures(data.items || []))
      .catch(err => { console.error('Failed to fetch figures:', err); setError('获取名人列表失败，请稍后重试') })
      .finally(() => setLoading(false))
  }, [activeField, retryKey])

  useEffect(() => { loadFigures() }, [loadFigures])

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative pt-12 pb-4 px-4 overflow-hidden">
        {/* Top glow orb — light theme */}
        <div
          className="absolute -top-20 left-1/2 -translate-x-1/2 w-[600px] h-[300px] pointer-events-none"
          style={{ background: 'radial-gradient(ellipse at center, rgba(59,130,246,0.06) 0%, transparent 70%)' }}
        />

        <div className="relative max-w-6xl mx-auto text-center">
          {/* Badge */}
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-5"
            style={{
              background: 'rgba(59,130,246,0.06)',
              border: '1px solid rgba(59,130,246,0.2)',
            }}
          >
            <div className="w-2 h-2 rounded-full" style={{ background: '#3b82f6' }} />
            <span className="text-[0.65rem] font-mono tracking-[0.2em] uppercase" style={{ color: '#3b82f6' }}>
              Hall of Fame
            </span>
          </div>

          <BrushRevealHeading as="h1" className="mb-2" delay={0.1}>
            <span className="text-4xl md:text-5xl tracking-[0.06em] font-bold font-mono text-foreground">
              <Globe className="w-8 h-8 md:w-10 md:h-10 inline-block mr-3 -mt-1" style={{ color: '#3b82f6' }} />
              名人堂
            </span>
          </BrushRevealHeading>

          <p className="text-sm max-w-md mx-auto font-mono tracking-wide text-muted-foreground">
            <span style={{ color: '#3b82f6' }}>&gt;</span> 与历史上的智者对话
            <span
              className="inline-block w-2 h-4 ml-1.5 animate-pulse rounded-sm"
              style={{ background: 'rgba(59,130,246,0.3)', verticalAlign: 'middle' }}
            />
          </p>

          {/* Stats line */}
          <div className="flex items-center justify-center gap-6 mt-4 text-[0.6rem] font-mono tracking-widest uppercase text-muted-foreground/40">
            <span className="flex items-center gap-1.5">
              <Hexagon className="w-2.5 h-2.5" style={{ color: 'rgba(59,130,246,0.3)' }} />
              {figures.length} FIGURES
            </span>
            <span className="w-px h-3 bg-border" />
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: '#22c55e' }} />
              ONLINE
            </span>
          </div>
        </div>
      </section>

      {/* 3D Globe Section — plain Earth, no markers */}
      {!loading && !error && showGlobe && (
        <section className="relative px-4 -mt-2">
          <HallOfFameEarth className="max-w-4xl mx-auto" />
          <p className="text-center text-[0.6rem] font-mono tracking-widest mt-1 text-muted-foreground/25">
            拖拽旋转 · 滚轮缩放
          </p>
        </section>
      )}

      {/* Filter Bar — light glass-morphism */}
      <div className="sticky top-0 z-30 pb-4" style={{ background: 'linear-gradient(to bottom, #fafafa 0%, #fafafa 60%, transparent 100%)' }}>
        <div
          className="max-w-3xl mx-auto px-4 py-2.5 rounded-xl backdrop-blur-xl"
          style={{
            background: 'rgba(255,255,255,0.8)',
            border: '1px solid rgba(203,213,225,0.5)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div className="flex flex-wrap gap-2 justify-center">
            {FIGURE_FIELD_FILTERS.map(field => {
              const isActive = activeField === field
              return (
                <button
                  key={field}
                  onClick={() => setActiveField(field)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-mono tracking-wider transition-all duration-300 border',
                  )}
                  style={isActive
                    ? {
                      background: 'rgba(59,130,246,0.1)',
                      borderColor: 'rgba(59,130,246,0.35)',
                      color: '#3b82f6',
                      boxShadow: '0 2px 8px rgba(59,130,246,0.1)',
                    }
                    : {
                      background: 'rgba(241,245,249,0.6)',
                      borderColor: 'rgba(203,213,225,0.4)',
                      color: '#64748b',
                    }
                  }
                >
                  {field}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="max-w-6xl mx-auto px-4 pb-16">
        {/* Loading */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <Loader2 className="w-6 h-6 animate-spin" style={{ color: '#3b82f6' }} />
            <span className="text-xs font-mono tracking-widest text-muted-foreground">LOADING FIGURES...</span>
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div className="flex justify-center py-20">
            <ErrorRetry message={error} onRetry={() => setRetryKey(k => k + 1)} />
          </div>
        )}

        {/* Empty */}
        {!loading && !error && figures.length === 0 && (
          <EmptyState
            icon={Cpu}
            title="暂无名人"
            description="名人堂还没有收录人物，管理员正在筹备中"
          />
        )}

        {/* Card Grid */}
        {!loading && !error && figures.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 stagger-children">
            {figures.map((figure) => (
              <div key={figure.id}>
                <FigureCard figure={figure} />
              </div>
            ))}
          </div>
        )}

        {/* Bottom decorative line */}
        <div className="mt-12 flex justify-center">
          <div
            className="h-px w-32"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(59,130,246,0.12), transparent)' }}
          />
        </div>
      </div>
    </div>
  )
}
