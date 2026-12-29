// AIAnswerCard — displays an AI answer with citations, confidence badge, feedback buttons
// Enhanced: structured summary rendering, avatar replaced with base-portrait.png
import { useState } from 'react'
import { ThumbsUp, ThumbsDown, ExternalLink, ChevronDown, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Citation, StructuredSummary } from '@/types'

interface AIAnswerCardProps {
  content: string
  citations: Citation[]
  confidence: number | null
  messageId?: string
  feedback?: 'helpful' | 'not_helpful' | null
  onFeedback?: (messageId: string, feedback: 'helpful' | 'not_helpful') => void
  isLoading?: boolean
  structuredSummary?: StructuredSummary
}

function ConfidenceBadge({ value }: { value: number | null }) {
  if (value === null) return null
  const color = value >= 0.7
    ? 'bg-chart-3/15 text-chart-3 border-chart-3/20'
    : value >= 0.4
      ? 'bg-chart-4/15 text-chart-4 border-chart-4/20'
      : 'bg-chart-1/15 text-chart-1 border-chart-1/20'
  return (
    <span className={cn('text-[11px] px-1.5 py-0.5 rounded border', color)}>
      {Math.round(value * 100)}% 置信度
    </span>
  )
}

function StructuredSummaryView({ summary }: { summary: StructuredSummary }) {
  const [expandedChapters, setExpandedChapters] = useState<Set<number>>(new Set())

  const toggleChapter = (i: number) => {
    setExpandedChapters(prev => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }

  if (!summary.chapters?.length) return null

  return (
    <div className="mt-3 border border-border/50 rounded-lg overflow-hidden">
      <div className="px-3 py-2 bg-muted/30 border-b border-border/30 flex items-center gap-2">
        <span className="text-sm font-medium">📖 {summary.title} — 内容摘要</span>
      </div>
      <div className="divide-y divide-border/20">
        {summary.chapters.map((ch, i) => {
          const isExpanded = expandedChapters.has(i)
          return (
            <div key={i}>
              <button
                onClick={() => toggleChapter(i)}
                className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted/20 transition-colors"
              >
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                )}
                <span className={cn(isExpanded && 'font-medium text-primary')}>
                  {ch.heading}
                </span>
              </button>
              {isExpanded && (
                <div className="px-8 pb-3 text-sm text-muted-foreground/80 leading-relaxed">
                  {ch.summary}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function AIAnswerCard({ content, citations, confidence, messageId, feedback, onFeedback, isLoading, structuredSummary }: AIAnswerCardProps) {
  const [feedbackState, setFeedbackState] = useState(feedback || null)

  const handleFeedback = (type: 'helpful' | 'not_helpful') => {
    if (!messageId) return
    const newValue = feedbackState === type ? null : type
    setFeedbackState(newValue)
    if (newValue) onFeedback?.(messageId, newValue)
  }

  if (isLoading) {
    return (
      <div className="flex items-start gap-3 py-3">
        <div className="w-7 h-7 rounded-full overflow-hidden shrink-0">
          <img
            src="/images/characters/base-portrait.png"
            alt="AI助手"
            className="w-full h-full object-cover animate-pulse"
          />
        </div>
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-muted rounded animate-pulse w-3/4" />
          <div className="h-3 bg-muted rounded animate-pulse w-1/2" />
          <div className="h-3 bg-muted rounded animate-pulse w-2/3" />
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3 py-3 group">
      <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 mt-0.5">
        <img
          src="/images/characters/base-portrait.png"
          alt="AI助手"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="flex-1 min-w-0">
        {/* Answer content */}
        <div className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
          {content}
        </div>

        {/* Structured summary (when available) */}
        {structuredSummary && (
          <StructuredSummaryView summary={structuredSummary} />
        )}

        {/* Confidence + Feedback row */}
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <ConfidenceBadge value={confidence} />
          {messageId && (
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => handleFeedback('helpful')}
                className={cn(
                  'p-1 rounded hover:bg-muted transition-colors',
                  feedbackState === 'helpful' && 'text-chart-3'
                )}
                title="有帮助"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleFeedback('not_helpful')}
                className={cn(
                  'p-1 rounded hover:bg-muted transition-colors',
                  feedbackState === 'not_helpful' && 'text-chart-1'
                )}
                title="无帮助"
              >
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Citations */}
        {citations.length > 0 && (
          <div className="mt-3 pt-3 border-t border-border/50">
            <p className="text-xs font-medium text-muted-foreground/65 mb-1.5">参考来源</p>
            <div className="flex flex-wrap gap-1.5">
              {citations.map((c, i) => (
                <a
                  key={c.contentId}
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-muted/50 hover:bg-muted text-muted-foreground/75 hover:text-foreground transition-colors border border-border/40"
                  title={c.excerpt}
                >
                  <span className="font-medium text-primary/70">[{i + 1}]</span>
                  <span className="truncate max-w-[120px]">{c.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0 opacity-50" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
