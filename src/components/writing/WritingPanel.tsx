// WritingPanel — AI 写作助手侧边面板
// 嵌入 UploadPage / EditContentDialog，提供润色、排版、提纲生成、引用生成
import { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import {
  Sparkles, AlignLeft, ListTree, Quote, Loader2, Copy, Check, ArrowLeftRight,
  Wand2, BookOpen, FileText,
} from 'lucide-react'
import type { WritingMode, OutlineChapter, CitationItem } from '@/store/writingStore'

interface WritingPanelProps {
  /** Initial text from the parent editor (pre-populates input) */
  initialText?: string
  /** Called when user wants to apply AI result to editor */
  onApply?: (text: string) => void
  /** Whether the panel is embedded (compact) or standalone */
  embedded?: boolean
  className?: string
}

const MODES: { key: WritingMode; label: string; icon: typeof Sparkles }[] = [
  { key: 'polish', label: '润色', icon: Wand2 },
  { key: 'format', label: '排版', icon: AlignLeft },
  { key: 'outline', label: '提纲', icon: ListTree },
  { key: 'citations', label: '引用', icon: Quote },
]

const POLISH_STYLES = [
  { value: 'concise' as const, label: '简洁' },
  { value: 'academic' as const, label: '学术' },
  { value: 'casual' as const, label: '随性' },
]

const OUTLINE_LEVELS = [
  { value: 'beginner' as const, label: '入门' },
  { value: 'intermediate' as const, label: '中级' },
  { value: 'advanced' as const, label: '进阶' },
]

export function WritingPanel({ initialText = '', onApply, embedded = false, className }: WritingPanelProps) {
  const [mode, setMode] = useState<WritingMode>('polish')
  const [inputText, setInputText] = useState(initialText)
  const [polishStyle, setPolishStyle] = useState<'academic' | 'casual' | 'concise'>('concise')
  const [outlineLevel, setOutlineLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Results
  const [polishedText, setPolishedText] = useState('')
  const [formattedText, setFormattedText] = useState('')
  const [outline, setOutline] = useState<{ title: string; chapters: OutlineChapter[] } | null>(null)
  const [citations, setCitations] = useState<CitationItem[]>([])

  // Copy feedback
  const [copied, setCopied] = useState(false)

  // Update input when initialText changes externally
  const updateInput = useCallback((text: string) => {
    setInputText(text)
  }, [])

  // Expose updateInput for parent to call
  if (typeof window !== 'undefined') {
    ;(window as any).__writingPanelSetText = updateInput
  }

  const getResultText = (): string => {
    switch (mode) {
      case 'polish': return polishedText
      case 'format': return formattedText
      case 'outline': return outline
        ? `# ${outline.title}\n\n${outline.chapters.map(c =>
          `## ${c.heading}\n${c.keyPoints.map(p => `- ${p}`).join('\n')}`
        ).join('\n\n')}`
        : ''
      case 'citations': return citations.map(c => `- ${c.format}（关键词：${c.searchKeyword}）`).join('\n')
    }
  }

  const handleSubmit = async () => {
    const text = inputText.trim()
    if (!text) { setError('请输入文本'); return }

    setLoading(true)
    setError('')

    try {
      let endpoint = ''
      let body: Record<string, unknown> = { text }

      switch (mode) {
        case 'polish':
          endpoint = '/api/writing/polish'
          body = { text, style: polishStyle }
          break
        case 'format':
          endpoint = '/api/writing/format'
          break
        case 'outline':
          endpoint = '/api/writing/outline'
          body = { topic: text, level: outlineLevel }
          break
        case 'citations':
          endpoint = '/api/writing/citations'
          break
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || `请求失败 (${res.status})`)
      }

      const data = await res.json()

      switch (mode) {
        case 'polish':
          setPolishedText(data.polished)
          break
        case 'format':
          setFormattedText(data.formatted)
          break
        case 'outline':
          setOutline(data)
          break
        case 'citations':
          setCitations(data.citations || [])
          break
      }
    } catch (err: any) {
      setError(err.message || '请求失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = () => {
    const text = getResultText()
    if (!text) return
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }).catch(() => {})
  }

  const handleApply = () => {
    const text = getResultText()
    if (text && onApply) onApply(text)
  }

  const hasResult = (() => {
    switch (mode) {
      case 'polish': return !!polishedText
      case 'format': return !!formattedText
      case 'outline': return !!outline
      case 'citations': return citations.length > 0
    }
  })()

  const inputHeight = embedded ? 'min-h-[100px]' : 'min-h-[200px]'

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* Mode tabs */}
      <div className="flex gap-1 bg-secondary/50 rounded-lg p-1">
        {MODES.map(m => (
          <button
            key={m.key}
            onClick={() => { setMode(m.key); setError('') }}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-colors',
              mode === m.key
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <m.icon className="w-3.5 h-3.5" />
            {m.label}
          </button>
        ))}
      </div>

      {/* Style options (mode-specific) */}
      {mode === 'polish' && (
        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground shrink-0">风格：</span>
          {POLISH_STYLES.map(s => (
            <button
              key={s.value}
              onClick={() => setPolishStyle(s.value)}
              className={cn(
                'px-2 py-0.5 rounded text-xs transition-colors',
                polishStyle === s.value
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary/50 text-muted-foreground hover:text-foreground'
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {mode === 'outline' && (
        <div className="flex items-center gap-1">
          <span className="text-xs text-muted-foreground shrink-0">难度：</span>
          {OUTLINE_LEVELS.map(l => (
            <button
              key={l.value}
              onClick={() => setOutlineLevel(l.value)}
              className={cn(
                'px-2 py-0.5 rounded text-xs transition-colors',
                outlineLevel === l.value
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary/50 text-muted-foreground hover:text-foreground'
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
      )}

      {/* Input area */}
      <div>
        <label className="text-xs text-muted-foreground mb-1 block">
          {mode === 'outline' ? '输入主题' : mode === 'citations' ? '输入文本' : '输入待处理的文本'}
        </label>
        <Textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={
            mode === 'outline' ? '例如：高等数学中极限概念的学习方法' :
            mode === 'citations' ? '粘贴需要生成引用的文本...' :
            '粘贴或输入需要 AI 处理的文本...'
          }
          className={inputHeight}
          rows={embedded ? 3 : 6}
        />
      </div>

      {/* Submit button */}
      <Button
        onClick={handleSubmit}
        disabled={loading || !inputText.trim()}
        className="w-full gap-2"
        size="sm"
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Sparkles className="w-4 h-4" />
        )}
        {loading ? '处理中...' : `开始${MODES.find(m => m.key === mode)?.label}`}
      </Button>

      {/* Error */}
      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}

      {/* Result area */}
      {hasResult && (
        <div className="border rounded-lg bg-secondary/20 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">AI 结果</span>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleCopy} title="复制">
                {copied ? <Check className="w-3.5 h-3.5 text-[#00FF88]" /> : <Copy className="w-3.5 h-3.5" />}
              </Button>
              {onApply && (mode === 'polish' || mode === 'format') && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={handleApply}
                  title="替换原文"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </div>

          <div className="text-sm whitespace-pre-wrap leading-relaxed max-h-[300px] overflow-y-auto">
            {mode === 'polish' && polishedText}
            {mode === 'format' && formattedText}
            {mode === 'outline' && outline && (
              <div>
                <h3 className="font-semibold text-base mb-2">{outline.title}</h3>
                {outline.chapters.map((ch, i) => (
                  <div key={i} className="mb-2">
                    <h4 className="font-medium text-sm">{i + 1}. {ch.heading}</h4>
                    <ul className="list-disc list-inside text-muted-foreground text-xs space-y-0.5 mt-0.5">
                      {ch.keyPoints.map((p, j) => <li key={j}>{p}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            )}
            {mode === 'citations' && (
              <div className="space-y-2">
                {citations.map((c, i) => (
                  <div key={i} className="border-l-2 border-primary/30 pl-2 text-xs">
                    <p className="font-medium">{c.topic}</p>
                    <p className="text-muted-foreground">{c.format}</p>
                    <p className="text-muted-foreground/70">
                      {c.suggestedSource} · 搜索：{c.searchKeyword}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Apply button (full width for non-compact) */}
          {onApply && (mode === 'polish' || mode === 'format') && !embedded && (
            <Button variant="secondary" size="sm" className="w-full gap-2 mt-2" onClick={handleApply}>
              <ArrowLeftRight className="w-3.5 h-3.5" />
              替换到编辑器
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** Compact inline version: just an AI button with mode selector that opens a popover */
export function WritingButton({
  onGetEditorText,
  onApply,
}: {
  onGetEditorText: () => string
  onApply: (text: string) => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-xs"
        onClick={() => {
          if (!open) {
            // Pre-fill with editor content when opening
            const text = onGetEditorText()
            if (typeof window !== 'undefined') {
              ;(window as any).__writingPanelSetText?.(text)
            }
          }
          setOpen(!open)
        }}
      >
        <Sparkles className="w-3.5 h-3.5" />
        AI 写作
      </Button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 w-[380px] bg-popover border rounded-lg shadow-lg p-4">
          <WritingPanel
            initialText={onGetEditorText()}
            onApply={(text) => { onApply(text); setOpen(false) }}
            embedded
          />
        </div>
      )}
    </div>
  )
}
