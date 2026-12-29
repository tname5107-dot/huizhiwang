import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { CardContent, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { EDUCATION_LEVELS, SUBJECTS, SORT_OPTIONS, TIME_FILTERS, CATEGORY_COLORS, type EducationLevel, type KnowledgeItem } from '@/types'
import { Pagination } from '@/components/ui/pagination'
import { AuthorLine, ListItemCard, SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { useFetch } from '@/hooks/useFetch'
import { BookOpen, Search, FileText, Bookmark, Star } from 'lucide-react'
import { BrushRevealHeading } from '@/animations'
import { AIFloatingButton } from '@/components/ai/AIFloatingButton'

interface KnowledgeResponse {
  items?: KnowledgeItem[]
  total?: number
  limit?: number
}

export function ZhiZhiWuPage() {
  const [level, setLevel] = useState<string>('all')
  const [subject, setSubject] = useState('')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [time, setTime] = useState('all')
  const [page, setPage] = useState(1)
  const navigate = useNavigate()

  const url = useMemo(() => {
    const params = new URLSearchParams()
    if (level !== 'all') params.set('level', level)
    if (subject) params.set('subject', subject)
    if (search) params.set('search', search)
    params.set('sort', sort)
    params.set('time', time)
    params.set('page', String(page))
    params.set('limit', '12')
    return `/api/knowledge?${params}`
  }, [level, subject, search, sort, time, page])

  const { data, loading, error, refetch } = useFetch<KnowledgeResponse>(url)

  const items: KnowledgeItem[] = data?.items ?? (Array.isArray(data) ? data as unknown as KnowledgeItem[] : [])
  const totalPages = Math.ceil((data?.total || 0) / (data?.limit || 12))

  useEffect(() => { setPage(1) }, [level, subject, search, sort, time])

  const subjects = level !== 'all' ? SUBJECTS[level as EducationLevel] || [] : []

  return (
    <div>
      {/* Title */}
      <div className="mb-2">
        <BrushRevealHeading as="h1" className="text-3xl font-bold font-heading flex items-center gap-2">
          <BookOpen className="w-7 h-7 text-primary" />
          知无涯
        </BrushRevealHeading>
        <p className="text-sm mt-1 ml-9 italic font-[family-name:var(--font-display)]" style={{ color: '#3E2723', opacity: 0.7 }}>
          我生也有涯，而知也无涯
        </p>
      </div>

      {/* Search + Sort/Filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4 ml-9">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="搜索知识..."
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            className="pl-9 bg-card/95 backdrop-blur-sm border border-border/50"
          />
        </div>
        <div className="flex gap-2">
          <Select value={sort} onValueChange={(v: string | null) => setSort(v ?? 'newest')}>
            <SelectTrigger size="sm" className="bg-card/90 backdrop-blur-sm border border-border/40 gap-1 text-xs h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={time} onValueChange={(v: string | null) => setTime(v ?? 'all')}>
            <SelectTrigger size="sm" className="bg-card/90 backdrop-blur-sm border border-border/40 gap-1 text-xs h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIME_FILTERS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Education Level Tabs */}
      <div className="mb-4">
        <Tabs value={level} onValueChange={(v: string) => { setLevel(v); setSubject('') }}>
          <TabsList variant="line" className="bg-transparent flex-wrap h-auto gap-0.5">
            <TabsTrigger value="all" className="text-sm">全部学段</TabsTrigger>
            {EDUCATION_LEVELS.map(l => (
              <TabsTrigger key={l.value} value={l.value} className="text-sm">{l.label}</TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Subject filter - shown when a level is selected */}
      {level !== 'all' && subjects.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <Badge
            variant={subject === '' ? 'default' : 'outline'}
            className="cursor-pointer text-xs font-normal"
            onClick={() => setSubject('')}
          >
            全部
          </Badge>
          {subjects.map(s => (
            <Badge
              key={s}
              variant={subject === s ? 'default' : 'outline'}
              className="cursor-pointer text-xs font-normal"
              onClick={() => setSubject(subject === s ? '' : s)}
            >
              {s}
            </Badge>
          ))}
        </div>
      )}

      {/* Results */}
      {loading ? (
        <SkeletonCard count={5} />
      ) : error && items.length === 0 ? (
        <ErrorRetry message={error} onRetry={refetch} />
      ) : items.length === 0 ? (
        <EmptyState icon={BookOpen} title="暂无相关知识" description="换个学段或学科试试" />
      ) : (
        <div className="space-y-4">
          {items.map((item, i) => (
            <ListItemCard key={item.id} onClick={() => navigate(`/zhizhiwu/${item.id}`)} delay={i * 60}>
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="secondary" className={`text-xs font-normal border ${CATEGORY_COLORS[item.educationLevel] || 'bg-primary/8 text-primary'}`}>
                  {EDUCATION_LEVELS.find(l => l.value === item.educationLevel)?.label}
                </Badge>
                <Badge variant="outline" className="text-xs font-normal">{item.subject}</Badge>
                {item.type === 'file' && (
                  <Badge variant="outline" className="text-xs font-normal gap-1">
                    <FileText className="w-2.5 h-2.5" />文件
                  </Badge>
                )}
                {item.featured && (
                  <Badge className="text-xs font-normal gap-1 bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25">
                    <Star className="w-2.5 h-2.5" />精华
                  </Badge>
                )}
              </div>
              <CardTitle className="text-lg group-hover:text-primary transition-colors">{item.title}</CardTitle>
              <CardDescription className="line-clamp-2 leading-relaxed indent-[2em]">{item.summary}</CardDescription>
              <CardContent className="p-5 pt-0">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <AuthorLine author={item.author} date={item.createdAt} />
                  <div className="flex items-center gap-4">
                    <span>{item.likesCount} 赞</span>
                    <span>{item.commentsCount} 评论</span>
                    <span className="flex items-center gap-1"><Bookmark className="w-3 h-3" />{item.bookmarksCount}</span>
                  </div>
                </div>
              </CardContent>
            </ListItemCard>
          ))}
        </div>
      )}
      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      <AIFloatingButton module="knowledge" />
    </div>
  )
}
