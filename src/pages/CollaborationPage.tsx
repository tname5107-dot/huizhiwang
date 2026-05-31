import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { COLLABORATION_TABS, SORT_OPTIONS, TIME_FILTERS, type CommunityPost, type ReputationEntry } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { AuthorLine, StatsLine, ListItemCard, SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { Handshake, Search, Plus, Star, GraduationCap, Users, BookOpen } from 'lucide-react'

const TYPE_ICONS: Record<string, typeof Handshake> = {
  find_teacher: GraduationCap,
  find_student: Users,
  find_classmate: BookOpen,
  find_partner: Handshake,
}

export function CollaborationPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [type, setType] = useState<string>('all')
  const [sort, setSort] = useState('newest')
  const [time, setTime] = useState('all')
  const [search, setSearch] = useState('')
  const [posts, setPosts] = useState<CommunityPost[]>([])
  const [reputation, setReputation] = useState<ReputationEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(() => {
    setLoading(true)
    setError(null)
    const params = new URLSearchParams()
    if (type !== 'all') params.set('type', type)
    if (search) params.set('search', search)
    params.set('sort', sort)
    params.set('time', time)
    const repCat = type !== 'all' ? type.replace('find_', '') : 'all'
    Promise.all([
      fetch(`/api/collaboration?${params}`).then(r => r.json()),
      fetch('/api/collaboration/reputation/list').then(r => r.json()),
    ]).then(([postData, repData]) => {
      setPosts(postData)
      setReputation(repData)
    }).catch(err => {
      console.error('Failed to load collaboration page:', err)
      setError('加载失败，请稍后重试')
    }).finally(() => {
      setLoading(false)
    })
  }, [type, sort, time, search])

  useEffect(() => { fetchData() }, [fetchData])

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold font-[family-name:var(--font-heading)] flex items-center gap-2">
            <Handshake className="w-7 h-7 text-primary" />
            协作
          </h1>
          <p className="text-sm text-muted-foreground mt-1 ml-9">找老师、找学生、找同学、找伙伴，一起学习进步</p>
        </div>
        {user && (
          <Button onClick={() => navigate('/upload/collaboration')} className="gap-2 shrink-0">
            <Plus className="w-4 h-4" />
            发布协作
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="搜索协作..." value={search} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)} className="pl-9 bg-secondary/30 border-0" />
        </div>
        <div className="flex gap-2">
          <Select value={sort} onValueChange={(v: string | null) => setSort(v ?? 'newest')}>
            <SelectTrigger size="sm" className="bg-secondary/30 border-0 gap-1 text-xs h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={time} onValueChange={(v: string | null) => setTime(v ?? 'all')}>
            <SelectTrigger size="sm" className="bg-secondary/30 border-0 gap-1 text-xs h-8">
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content - Posts */}
        <div className="lg:col-span-2">
          <Tabs value={type} onValueChange={setType} className="mb-6">
            <TabsList className="bg-secondary/50 flex-wrap h-auto gap-1 p-1">
              <TabsTrigger value="all" className="text-xs">全部</TabsTrigger>
              {COLLABORATION_TABS.map(tab => (
                <TabsTrigger key={tab.value} value={tab.value} className="text-xs gap-1">
                  {(() => { const Icon = TYPE_ICONS[tab.value]; return <Icon className="w-3 h-3" /> })()}
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {loading ? (
            <SkeletonCard count={4} />
          ) : error && posts.length === 0 ? (
            <ErrorRetry message={error} onRetry={fetchData} />
          ) : posts.length === 0 ? (
            <EmptyState icon={Handshake} title="暂无协作信息" description="来发布第一条协作吧"
              action={user ? <Button onClick={() => navigate('/upload/collaboration')} className="gap-2"><Plus className="w-4 h-4" />发布协作</Button> : undefined}
            />
          ) : (
            <div className="space-y-4">
              {posts.map((post, i) => (
                <ListItemCard key={post.id} onClick={() => navigate(`/collaboration/${post.id}`)} delay={i * 60}>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="secondary" className="text-[10px] font-normal bg-primary/8 text-primary gap-1">
                      {(() => { const Icon = TYPE_ICONS[post.type]; return Icon ? <Icon className="w-2.5 h-2.5" /> : null })()}
                      {COLLABORATION_TABS.find(t => t.value === post.type)?.label}
                    </Badge>
                    {post.featured && (
                      <Badge className="text-[10px] font-normal gap-1 bg-amber-500/15 text-amber-600 border-amber-500/20">
                        <Star className="w-2.5 h-2.5" />精华
                      </Badge>
                    )}
                  </div>
                  <CardTitle className="text-lg group-hover:text-primary transition-colors">{post.title}</CardTitle>
                  <CardDescription className="line-clamp-2 leading-relaxed indent-[2em]">{post.content.replace(/<[^>]*>/g, '')}</CardDescription>
                  <CardContent className="p-5 pt-0">
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <AuthorLine author={post.author} date={post.createdAt} />
                      <StatsLine likes={post.likesCount} comments={post.commentsCount} views={post.viewsCount} />
                    </div>
                  </CardContent>
                </ListItemCard>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar - Reputation Rankings */}
        <div className="space-y-5">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2 font-[family-name:var(--font-heading)]">
                <Star className="w-4 h-4 text-amber-500" />
                口碑排行榜
              </CardTitle>
              <CardDescription className="text-xs">
                {type === 'all' ? '各分类评分最高的用户' : COLLABORATION_TABS.find(t => t.value === type)?.label + '评分排名'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {reputation.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">暂无评价数据</p>
              ) : (
                reputation.slice(0, 5).map((entry, i) => (
                  <div key={entry.user.id} className="flex items-center gap-3">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      i === 0 ? 'bg-amber-500 text-white' :
                      i === 1 ? 'bg-slate-400 text-white' :
                      i === 2 ? 'bg-amber-700 text-white' :
                      'bg-secondary text-muted-foreground'
                    }`}>{i + 1}</span>
                    <Avatar className="h-7 w-7 shrink-0">
                      <AvatarFallback className="text-[10px] bg-secondary text-secondary-foreground">
                        {entry.user.username.slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{entry.user.username}</p>
                      <p className="text-[10px] text-muted-foreground">{entry.reviewCount} 条评价</p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      <span className="text-sm font-semibold">{entry.rating}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold font-[family-name:var(--font-heading)]">分类说明</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {COLLABORATION_TABS.map(tab => (
                <div key={tab.value} className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-lg bg-primary/8 flex items-center justify-center shrink-0 mt-0.5">
                    {(() => { const Icon = TYPE_ICONS[tab.value]; return <Icon className="w-3.5 h-3.5 text-primary" /> })()}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tab.label}</p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {tab.value === 'find_teacher' && '寻找经验丰富的老师进行一对一辅导'}
                      {tab.value === 'find_student' && '老师或辅导者寻找学习者的机会'}
                      {tab.value === 'find_classmate' && '寻找一起学习、互相监督的同学'}
                      {tab.value === 'find_partner' && '寻找志同道合的学习伙伴或兴趣搭档'}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
