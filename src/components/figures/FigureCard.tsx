import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import type { Figure } from '@/types'
import { ChevronRight } from 'lucide-react'

interface FigureCardProps {
  figure: Figure
  className?: string
}

// Field accent colors — slightly desaturated for light theme
const FIELD_ACCENT: Record<string, { glow: string; border: string; text: string; bg: string }> = {
  '数学':    { glow: 'rgba(59,130,246,0.1)',   border: '#3b82f6', text: '#3b82f6', bg: 'rgba(59,130,246,0.06)' },
  '物理学':  { glow: 'rgba(6,182,212,0.1)',    border: '#06b6d4', text: '#06b6d4', bg: 'rgba(6,182,212,0.06)' },
  '哲学':    { glow: 'rgba(139,92,246,0.1)',   border: '#8b5cf6', text: '#8b5cf6', bg: 'rgba(139,92,246,0.06)' },
  '天文学':  { glow: 'rgba(99,102,241,0.1)',   border: '#6366f1', text: '#6366f1', bg: 'rgba(99,102,241,0.06)' },
  '心理学':  { glow: 'rgba(236,72,153,0.1)',   border: '#ec4899', text: '#ec4899', bg: 'rgba(236,72,153,0.06)' },
  '科学':    { glow: 'rgba(20,184,166,0.1)',   border: '#14b8a6', text: '#14b8a6', bg: 'rgba(20,184,166,0.06)' },
  '技术':    { glow: 'rgba(234,179,8,0.1)',    border: '#eab308', text: '#caa203', bg: 'rgba(234,179,8,0.08)' },
  '商业':    { glow: 'rgba(168,85,247,0.1)',   border: '#a855f7', text: '#a855f7', bg: 'rgba(168,85,247,0.06)' },
  '政治':    { glow: 'rgba(239,68,68,0.1)',    border: '#ef4444', text: '#ef4444', bg: 'rgba(239,68,68,0.06)' },
  '军事':    { glow: 'rgba(249,115,22,0.1)',   border: '#f97316', text: '#f97316', bg: 'rgba(249,115,22,0.06)' },
  '文学':    { glow: 'rgba(34,197,94,0.1)',    border: '#22c55e', text: '#16a34a', bg: 'rgba(34,197,94,0.06)' },
  '逻辑学':  { glow: 'rgba(100,116,139,0.1)',  border: '#64748b', text: '#64748b', bg: 'rgba(100,116,139,0.06)' },
}

const DEFAULT_ACCENT = { glow: 'rgba(59,130,246,0.06)', border: '#3b82f6', text: '#3b82f6', bg: 'rgba(59,130,246,0.04)' }

export function FigureCard({ figure, className }: FigureCardProps) {
  const [isHovered, setIsHovered] = useState(false)
  const primaryField = figure.fields?.[0] || ''
  const accent = FIELD_ACCENT[primaryField] || DEFAULT_ACCENT

  return (
    <Link
      to={`/figures/${figure.id}`}
      className={cn('block group', className)}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className="relative h-full rounded-xl overflow-hidden transition-all duration-300"
        style={{
          background: isHovered ? '#ffffff' : '#fdfdfd',
          border: `1px solid ${isHovered ? accent.border + '50' : 'rgba(203,213,225,0.6)'}`,
          boxShadow: isHovered
            ? `0 4px 20px ${accent.glow}, 0 0 0 1px ${accent.border}15`
            : '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        {/* Top accent line */}
        <div
          className="absolute top-0 inset-x-0 h-[2px] transition-opacity duration-300"
          style={{
            background: `linear-gradient(90deg, transparent, ${accent.border}60, transparent)`,
            opacity: isHovered ? 1 : 0,
          }}
        />

        {/* Corner decorations */}
        <div
          className="absolute top-0 left-0 w-3 h-3 border-t border-l rounded-tl transition-colors duration-300"
          style={{ borderColor: isHovered ? accent.border + '60' : 'transparent' }}
        />
        <div
          className="absolute top-0 right-0 w-3 h-3 border-t border-r rounded-tr transition-colors duration-300"
          style={{ borderColor: isHovered ? accent.border + '60' : 'transparent' }}
        />

        <div className="p-5">
          {/* Header: avatar + name */}
          <div className="flex items-start gap-4">
            {/* Hexagonal avatar frame */}
            <div className="shrink-0 relative">
              <div
                className="w-14 h-14 flex items-center justify-center relative z-10"
                style={{
                  clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                  background: accent.bg,
                  border: `1px solid ${accent.border}30`,
                }}
              >
                {figure.avatar ? (
                  <img src={figure.avatar} alt={figure.name} className="w-full h-full object-cover" />
                ) : (
                  <span
                    className="text-lg font-bold font-mono tracking-wider"
                    style={{ color: accent.text }}
                  >
                    {figure.name[0]}
                  </span>
                )}
              </div>
              {/* Hex glow ring on hover */}
              <div
                className="absolute inset-0 transition-opacity duration-300"
                style={{
                  clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)',
                  boxShadow: isHovered ? `0 0 12px ${accent.border}40` : 'none',
                  opacity: isHovered ? 1 : 0,
                }}
              />
            </div>

            {/* Name + era */}
            <div className="flex-1 min-w-0 pt-0.5">
              <h3
                className="text-base font-semibold transition-colors font-mono tracking-wide"
                style={{ color: isHovered ? accent.border : '#1e293b' }}
              >
                {figure.name}
              </h3>
              {figure.era && (
                <p className="text-xs mt-0.5 font-mono tracking-wider text-slate-400">
                  {figure.era}
                </p>
              )}
            </div>
          </div>

          {/* Field tags */}
          {figure.fields && figure.fields.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {figure.fields.slice(0, 3).map(field => {
                const fa = FIELD_ACCENT[field] || DEFAULT_ACCENT
                return (
                  <span
                    key={field}
                    className="text-[0.6rem] px-2 py-0.5 rounded-sm font-mono tracking-wider uppercase transition-all duration-200"
                    style={{
                      background: fa.bg,
                      border: `1px solid ${fa.border}25`,
                      color: fa.text,
                    }}
                  >
                    {field}
                  </span>
                )
              })}
            </div>
          )}

          {/* Bio snippet */}
          {figure.bio && (
            <p className="text-xs mt-3 line-clamp-2 leading-relaxed text-slate-500">
              {figure.bio}
            </p>
          )}

          {/* Bottom bar: indicator + CTA */}
          <div
            className="flex items-center justify-between mt-4 pt-3"
            style={{ borderTop: '1px solid #f1f5f9' }}
          >
            <div className="flex items-center gap-1.5">
              <div className="flex gap-[2px]">
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    className="w-1 h-4 rounded-full transition-all duration-300"
                    style={{
                      background: isHovered ? accent.border : '#e2e8f0',
                      opacity: isHovered ? 0.9 : 0.6,
                    }}
                  />
                ))}
              </div>
              <span className="text-[0.55rem] font-mono tracking-widest uppercase text-slate-300">
                Profile
              </span>
            </div>
            <span
              className="flex items-center gap-0.5 text-[0.65rem] font-mono transition-all duration-200"
              style={{ color: isHovered ? accent.border : '#94a3b8' }}
            >
              VIEW
              <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </div>

        {/* Scan line effect on hover */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            background: `linear-gradient(180deg, transparent 0%, ${accent.border}06 50%, transparent 100%)`,
            opacity: isHovered ? 1 : 0,
            transform: isHovered ? 'translateY(0)' : 'translateY(-100%)',
            transition: 'opacity 0.3s, transform 0.5s',
          }}
        />
      </div>
    </Link>
  )
}
