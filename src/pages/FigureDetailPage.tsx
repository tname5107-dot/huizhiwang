import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { FigureChatPanel } from '@/components/figures/FigureChatPanel'
import { Badge } from '@/components/ui/badge'
import { BrushRevealHeading } from '@/animations'
import { cn } from '@/lib/utils'
import type { Figure } from '@/types'
import { ArrowLeft, Quote, BookOpen, Loader2 } from 'lucide-react'

const FIELD_COLORS: Record<string, string> = {
  '数学': 'bg-cyan-100 text-cyan-700 border-cyan-200',
  '物理学': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  '天文学': 'bg-purple-100 text-purple-700 border-purple-200',
  '哲学': 'bg-violet-100 text-violet-700 border-violet-200',
  '心理学': 'bg-pink-100 text-pink-700 border-pink-200',
  '科学': 'bg-sky-100 text-sky-700 border-sky-200',
  '技术': 'bg-sky-100 text-sky-700 border-sky-200',
  '商业': 'bg-amber-100 text-amber-700 border-amber-200',
  '政治': 'bg-red-100 text-red-700 border-red-200',
  '军事': 'bg-orange-100 text-orange-700 border-orange-200',
  '文学': 'bg-yellow-100 text-yellow-700 border-yellow-200',
  '逻辑学': 'bg-slate-100 text-slate-600 border-slate-200',
}

export function FigureDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [figure, setFigure] = useState<Figure | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    setLoading(true)
    fetch(`/api/figures/${id}`)
      .then(r => r.json())
      .then(data => {
        if (data.error) { setError(data.error); return }
        setFigure(data)
      })
      .catch(err => { console.error(err); setError('获取名人信息失败') })
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    )
  }

  if (error || !figure) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">{error || '名人不存在'}</p>
        <Link to="/figures" className="text-sm text-primary hover:underline mt-4 inline-block">
          返回名人堂
        </Link>
      </div>
    )
  }

  return (
    <div>
      {/* Back link */}
      <Link
        to="/figures"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        返回名人堂
      </Link>

      {/* Split layout */}
      <div className="lg:grid lg:grid-cols-[1fr_400px] lg:gap-8">
        {/* Left: Bio */}
        <div>
          <div className="flex items-start gap-5 mb-6">
            {/* Large avatar */}
            <div className="shrink-0 w-24 h-24 rounded-2xl bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center overflow-hidden border border-primary/20 shadow-lg shadow-primary/5">
              {figure.avatar ? (
                <img src={figure.avatar} alt={figure.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-4xl font-bold text-primary font-mono">
                  {figure.name[0]}
                </span>
              )}
            </div>

            <div>
              <BrushRevealHeading as="h1" className="text-2xl md:text-3xl text-foreground font-mono mb-1">
                {figure.name}
              </BrushRevealHeading>
              {figure.nameEn && (
                <p className="text-sm text-muted-foreground/70 mb-2">{figure.nameEn}</p>
              )}
              {figure.era && (
                <p className="text-xs text-muted-foreground mb-2">{figure.era}</p>
              )}
              {figure.fields && figure.fields.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {figure.fields.map(field => (
                    <Badge key={field} variant="outline" className={cn('text-xs px-2 py-0.5', FIELD_COLORS[field] || '')}>
                      {field}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Bio */}
          {figure.bio && (
            <div className="prose prose-sm max-w-none mb-8">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground font-mono mb-3">
                <BookOpen className="w-5 h-5 text-[#00E5FF]" />
                生平
              </h3>
              <p className="text-sm text-[#94A3B8]/80 leading-relaxed whitespace-pre-wrap">
                {figure.bio}
              </p>
            </div>
          )}

          {/* Quotes */}
          {figure.quotes && figure.quotes.length > 0 && (
            <div className="mb-8">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground font-mono mb-3">
                <Quote className="w-5 h-5 text-[#00E5FF]" />
                名言
              </h3>
              <div className="space-y-2">
                {figure.quotes.map((quote, i) => (
                  <div
                    key={i}
                    className="border-l-2 border-[#00E5FF]/20 pl-4 py-1 text-sm text-[#94A3B8]/80 italic"
                  >
                    {quote}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Source materials */}
          {figure.sources && figure.sources.length > 0 && (
            <div className="mb-8">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground font-mono mb-3">
                <BookOpen className="w-5 h-5 text-[#00E5FF]" />
                资料来源
              </h3>
              <div className="space-y-1.5">
                {figure.sources.map(source => (
                  <div key={source.id} className="flex items-center justify-between text-xs text-muted-foreground py-1">
                    <span className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[0.6rem] px-1.5 py-0 border-[#00E5FF]/20 text-[#00E5FF]/80">
                        {source.sourceType === 'wikipedia' ? '百科' : source.sourceType === 'book' ? '书籍' : '文章'}
                      </Badge>
                      {source.title || '未命名资料'}
                    </span>
                    <span className="text-muted-foreground/50">
                      {source.chunkCount > 0 ? `${source.chunkCount} 个片段` : '未索引'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Related published works (knowledge entries linked to this figure) */}
          {figure.knowledgeEntries && figure.knowledgeEntries.length > 0 && (
            <div className="mb-8">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-foreground font-mono mb-3">
                <BookOpen className="w-5 h-5 text-[#00E5FF]" />
                相关著作
              </h3>
              <div className="space-y-2">
                {figure.knowledgeEntries.map(entry => (
                  <Link
                    key={entry.contentId}
                    to={`/zhizhiwu/${entry.contentId}`}
                    className="block p-3 rounded-lg border border-[#00E5FF]/10 hover:bg-[#00E5FF]/5 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate font-mono">
                          {entry.title}
                        </p>
                        {entry.summary && (
                          <p className="text-xs text-muted-foreground/70 mt-0.5 line-clamp-2">
                            {entry.summary}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {entry.sourceTypeLabel && (
                          <Badge variant="outline" className="text-[0.6rem] px-1.5 py-0 border-[#00E5FF]/20 text-[#00E5FF]/80">
                            {entry.sourceTypeLabel}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground/50 whitespace-nowrap">
                          {entry.likesCount > 0 && `${entry.likesCount} 赞 · `}{entry.viewsCount} 阅读
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Chat panel */}
        <div className="lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]">
          <FigureChatPanel figure={figure} className="h-full" />
        </div>
      </div>
    </div>
  )
}
