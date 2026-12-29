import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { COLLABORATION_TABS, SORT_OPTIONS, TIME_FILTERS, CATEGORY_COLORS, type CommunityPost, type ReputationEntry } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { AuthorLine, StatsLine, ListItemCard, SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ContentMenu } from '@/components/content/ContentMenu'
import { useContentList } from '@/hooks/useContentList'
import { Handshake, Search, Plus, Star, GraduationCap, Users, BookOpen } from 'lucide-react'
import { BrushRevealHeading } from '@/animations'
import { ModuleRecommendBar } from '@/components/agent/ModuleRecommendBar'
import { AIFloatingButton } from '@/components/ai/AIFloatingButton'

const TYPE_ICONS: Record<string, typeof Handshake> = {
  find_teacher: GraduationCap,
  find_student: Users,
  find_classmate: BookOpen,
  find_partner: Handshake,
}

export function CollaborationPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const { items: posts, loading, error, search, setSearch, sort, setSort, time, setTime, category: type, setCategory: setType, refetch } = useContentList<CommunityPost>({ baseUrl: '/api/collaboration' })
  const [reputation, setReputation] = useState<ReputationEntry[]>([])

  useEffect(() => {
    fetch('/api/collaboration/reputation/list')
      .then(r => r.json())
      .then(data => setReputation(data))
      .catch(() => {})
  }, [])

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <BrushRevealHeading as="h1" className="text-3xl font-bold font-heading flex items-center gap-2">
            <span className="tech-tag">协</span>
            协作
          </BrushRevealHeading>
          <p className="text-sm text-muted-foreground mt-1 ml-9">找老师、找学生、找同学、找伙伴，一起学习进步</p>
        </div>
        {user && (
          <Button onClick={() => navigate('/upload/collaboration')} className="gap-2 shrink-0">
            <Plus className="w-4 h-4" />
            发布协作
          </Button>
        )}
      </div>

      <ModuleRecommendBar module="collaboration" />

      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="搜索协作..." value={search} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)} className="pl-9 bg-card/95 backdrop-blur-sm border border-border/50" />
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content - Posts */}
        <div className="lg:col-span-2">
          <Tabs value={type} onValueChange={setType} className="mb-6">
            <TabsList variant="line" className="bg-transparent gap-0.5 flex-wrap h-auto">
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
            <ErrorRetry message={error} onRetry={refetch} />
          ) : posts.length === 0 ? (
            <EmptyState icon={Handshake} title="暂无协作信息" description="来发布第一条协作吧"
              action={user ? <Button onClick={() => navigate('/upload/collaboration')} className="gap-2"><Plus className="w-4 h-4" />发布协作</Button> : undefined}
            />
          ) : (
            <div className="space-y-4">
              {posts.map((post, i) => (
                <ListItemCard key={post.id} onClick={() => navigate(`/collaboration/${post.id}`)} delay={i * 60}>
                  <div className="relative">
                    <div className="absolute top-0 right-0 z-10">
                      <ContentMenu
                        contentId={post.id}
                        authorId={post.author.id}
                        contentType="collaboration"
                        onDeleted={() => refetch()}
                      />
                    </div>
                    <div className="flex items-center gap-2 mb-2 pr-8">
                      <Badge variant="secondary" className={`text-xs font-normal gap-1 border ${CATEGORY_COLORS[post.type] || 'bg-primary/8 text-primary'}`}>
                        {(() => { const Icon = TYPE_ICONS[post.type]; return Icon ? <Icon className="w-2.5 h-2.5" /> : null })()}
                        {COLLABORATION_TABS.find(t => t.value === post.type)?.label}
                      </Badge>
                      {post.featured && (
                        <Badge className="text-xs font-normal gap-1 bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/25">
                          <Star className="w-2.5 h-2.5" />精华
                        </Badge>
                      )}
                    </div>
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
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2 font-heading">
                <Star className="w-4 h-4 text-[#F59E0B]" />
                口碑排行榜
              </CardTitle>
              <CardDescription className="text-xs">
                {type === 'all' ? '各分类评分最高的用户' : COLLABORATION_TABS.find(t => t.value === type)?.label + '评分排名'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {reputation.length === 0 ? (
                <div className="text-center py-6 space-y-2">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-secondary/50 mb-1">
                    <Star className="w-5 h-5 text-muted-foreground/40" />
                  </div>
                  <p className="text-xs text-muted-foreground">暂无评价数据</p>
                  <p className="text-xs text-muted-foreground/65">成为第一个获得好评的用户吧</p>
                </div>
              ) : (
                reputation.slice(0, 5).map((entry, i) => (
                  <div key={entry.user.id} className="flex items-center gap-3">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      i === 0 ? 'bg-[#F59E0B] text-white' :
                      i === 1 ? 'bg-slate-400 text-white' :
                      i === 2 ? 'bg-[#B45309] text-white' :
                      'bg-secondary text-muted-foreground'
                    }`}>{i + 1}</span>
                    <Avatar className="h-7 w-7 shrink-0">
                      <AvatarImage src={entry.user.avatar} />
                      <AvatarFallback className="text-xs bg-secondary text-secondary-foreground">
                        {entry.user.username.slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{entry.user.username}</p>
                      <p className="text-xs text-muted-foreground">{entry.reviewCount} 条评价</p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Star className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                      <span className="text-sm font-semibold">{entry.rating}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-semibold font-heading">分类说明</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {COLLABORATION_TABS.map(tab => (
                <div key={tab.value} className="flex items-start gap-2">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${CATEGORY_COLORS[tab.value] || 'bg-primary/8'}`}>
                    {(() => { const Icon = TYPE_ICONS[tab.value]; return <Icon className="w-3.5 h-3.5" /> })()}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{tab.label}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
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
      <AIFloatingButton module="collaboration" />
    </div>
  )
}
