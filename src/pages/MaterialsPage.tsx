import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, BookMarked, FileText, Search, X } from 'lucide-react'
import { ChemText } from '@/components/chemistry'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

interface MaterialSection {
  title: string
  body: string
}

interface Material {
  id: string
  title: string
  subtitle: string
  stage: string
  tags: string[]
  source: string
  description: string
  sections: MaterialSection[]
}

const STAGE_LABELS: Record<string, string> = {
  junior: '初中',
  senior: '高中',
  college: '大学',
}

export function MaterialsPage() {
  const navigate = useNavigate()
  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeId, setActiveId] = useState<string>('')
  const [activeSection, setActiveSection] = useState(0)
  const [keyword, setKeyword] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/materials/chemistry.json', { signal: controller.signal })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((data: { materials: Material[] }) => {
        setMaterials(data.materials ?? [])
        setActiveId(data.materials?.[0]?.id ?? '')
      })
      .catch(err => {
        if (controller.signal.aborted) return
        console.error('[materials] 资料加载失败:', err)
        setError('资料加载失败，请确认静态资源已构建。')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  const active = useMemo(
    () => materials.find(m => m.id === activeId) ?? materials[0] ?? null,
    [materials, activeId]
  )

  // 关键词命中结果：列出所有资料中包含该词的章节，点击直接定位
  const hits = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    if (!q) return []
    const result: { materialId: string; materialTitle: string; index: number; title: string; excerpt: string }[] = []
    for (const m of materials) {
      m.sections.forEach((sec, index) => {
        const pos = sec.body.toLowerCase().indexOf(q)
        if (pos >= 0) {
          const from = Math.max(0, pos - 30)
          result.push({
            materialId: m.id,
            materialTitle: m.title,
            index,
            title: sec.title,
            excerpt: sec.body.slice(from, pos + q.length + 60).replace(/\n/g, ' '),
          })
        }
      })
    }
    return result
  }, [keyword, materials])

  const selectMaterial = (id: string) => {
    setActiveId(id)
    setActiveSection(0)
  }

  const currentSection = active?.sections[activeSection] ?? null

  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[13px] font-medium tracking-[0.16em] text-primary-deep">
            <BookMarked className="h-4 w-4" />
            汇知 · 专题资料
          </div>
          <h1 className="mt-3 font-heading text-[30px] leading-[1.15] font-semibold tracking-tight sm:text-[34px]">
            化学资料库
          </h1>
          <p className="mt-3 max-w-[60ch] text-[15.5px] leading-[1.8] text-muted-foreground">
            把讲义、方程式清单与高考专题训练直接搬进站内，按章节阅读、按关键词定位，公式随文排版。
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate('/learn')}>
          <ArrowLeft className="h-4 w-4" />
          回到学习台
        </Button>
      </header>

      {/* 搜索 */}
      <div className="relative max-w-2xl">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={keyword}
          onChange={e => setKeyword(e.target.value)}
          placeholder="搜索方程式、知识点或题干，例如：KMnO4、晶胞、同分异构、钠"
          className="h-11 pl-10 pr-10"
        />
        {keyword && (
          <button
            type="button"
            aria-label="清除搜索"
            onClick={() => setKeyword('')}
            className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {loading && (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <div className="h-64 animate-pulse rounded-xl border border-border/70 bg-muted/30" />
          <div className="h-96 animate-pulse rounded-xl border border-border/70 bg-muted/30" />
        </div>
      )}

      {!loading && error && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/[0.04] p-5">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <p className="text-[14px] leading-[1.7]">{error}</p>
        </div>
      )}

      {/* 搜索结果 */}
      {!loading && keyword.trim() && (
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold">
              命中 {hits.length} 个章节 <span className="font-normal text-muted-foreground">「{keyword.trim()}」</span>
            </h2>
            <button type="button" onClick={() => setKeyword('')} className="text-[12.5px] text-muted-foreground hover:text-foreground">
              关闭
            </button>
          </div>
          {hits.length === 0 ? (
            <p className="text-[13.5px] text-muted-foreground">未找到匹配内容，换个关键词试试。</p>
          ) : (
            <div className="grid max-h-80 gap-2 overflow-y-auto sm:grid-cols-2">
              {hits.slice(0, 40).map((hit, i) => (
                <button
                  key={`${hit.materialId}-${hit.index}-${i}`}
                  type="button"
                  onClick={() => {
                    selectMaterial(hit.materialId)
                    setActiveSection(hit.index)
                    setKeyword('')
                  }}
                  className="rounded-lg border border-border p-3 text-left transition-colors hover:border-primary/50 hover:bg-primary/[0.03]"
                >
                  <div className="text-[12px] text-muted-foreground">{hit.materialTitle}</div>
                  <div className="mt-0.5 text-[13.5px] font-medium">{hit.title}</div>
                  <div className="mt-1 line-clamp-2 text-[12px] text-muted-foreground">{hit.excerpt}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 资料列表 + 章节阅读 */}
      {!loading && active && (
        <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
          <aside className="space-y-2">
            <div className="px-1 text-[12px] font-medium tracking-wider text-muted-foreground">
              已收录资料 · {materials.length} 份
            </div>
            {materials.map(m => {
              const selected = m.id === active.id
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => selectMaterial(m.id)}
                  className={cn(
                    'w-full rounded-xl border p-4 text-left transition-colors',
                    selected
                      ? 'border-primary bg-primary/[0.04] shadow-sm'
                      : 'border-border bg-card hover:border-primary/40'
                  )}
                >
                  <div className="flex items-center gap-2">
                    <FileText className={cn('h-4 w-4 shrink-0', selected ? 'text-primary-deep' : 'text-muted-foreground')} />
                    <span className="text-[11.5px] text-muted-foreground">
                      {STAGE_LABELS[m.stage] ?? m.stage} · {m.sections.length} 节
                    </span>
                  </div>
                  <div className="mt-2 font-heading text-[15.5px] leading-[1.45] font-semibold">{m.title}</div>
                  <div className="mt-1 text-[12.5px] text-muted-foreground">{m.subtitle}</div>
                </button>
              )
            })}
          </aside>

          <div className="min-w-0">
            <div className="rounded-2xl border border-border bg-card">
              <div className="border-b border-border px-5 py-4 sm:px-6">
                <h2 className="font-heading text-[20px] font-semibold">{active.title}</h2>
                <p className="mt-1.5 text-[13.5px] leading-[1.75] text-muted-foreground">{active.description}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {active.tags.map(tag => (
                    <span key={tag} className="rounded-md bg-muted px-2 py-0.5 text-[11.5px] text-muted-foreground">
                      {tag}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[11.5px] text-muted-foreground/80">来源：{active.source}</p>
              </div>

              {/* 章节目录 */}
              <div className="flex gap-1.5 overflow-x-auto border-b border-border bg-muted/30 px-4 py-3 sm:px-6" aria-label="章节目录">
                {active.sections.map((sec, i) => (
                  <button
                    key={`${sec.title}-${i}`}
                    type="button"
                    onClick={() => setActiveSection(i)}
                    className={cn(
                      'shrink-0 rounded-lg border px-2.5 py-1.5 text-[12.5px] transition-colors',
                      i === activeSection
                        ? 'border-primary bg-card font-medium text-primary-deep shadow-sm'
                        : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
                    )}
                    title={sec.title}
                  >
                    {sec.title.length > 20 ? sec.title.slice(0, 20) + '…' : sec.title}
                  </button>
                ))}
              </div>

              {/* 正文 */}
              {currentSection && (
                <article className="px-5 py-6 sm:px-7">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h3 className="font-heading text-[17.5px] font-semibold">{currentSection.title}</h3>
                    <span className="shrink-0 font-mono text-[11.5px] text-muted-foreground">
                      {activeSection + 1} / {active.sections.length}
                    </span>
                  </div>
                  <ChemText
                    text={currentSection.body}
                    className="chem-reading whitespace-pre-line text-[14.5px] leading-[1.95]"
                  />
                  <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={activeSection === 0}
                      onClick={() => setActiveSection(prev => Math.max(0, prev - 1))}
                    >
                      上一节
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={activeSection === active.sections.length - 1}
                      onClick={() => setActiveSection(prev => Math.min(active.sections.length - 1, prev + 1))}
                    >
                      下一节
                    </Button>
                  </div>
                </article>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
