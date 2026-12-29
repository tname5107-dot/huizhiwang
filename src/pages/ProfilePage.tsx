import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthStore } from '@/store/authStore'
import { ErrorRetry } from '@/components/common'
import { EditProfileDialog } from '@/components/profile/EditProfileDialog'
import { FollowListDialog } from '@/components/user/FollowListDialog'
import { useProfileData } from '@/hooks/useProfileData'
import { EDUCATION_LEVELS, STATUS_LABELS, STATUS_COLORS, type KnowledgeItem, type CommunityPost } from '@/types'
import { BookOpen, MessageCircle, ArrowLeft, Edit, Bookmark, Heart } from 'lucide-react'

export function ProfilePage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [tab, setTab] = useState('knowledge')
  const [editOpen, setEditOpen] = useState(false)
  const [followDialog, setFollowDialog] = useState<{ open: boolean; mode: 'followers' | 'following' }>({ open: false, mode: 'followers' })

  const {
    knowledge, posts, bookmarks, bookmarkedPosts, likes, likedPosts,
    followerCount, followingCount, loading, error, refetch,
  } = useProfileData(user?.id)

  if (!user) { navigate('/login'); return null }

  const renderContentCards = (items: KnowledgeItem[] | CommunityPost[], type: 'knowledge' | 'post') =>
    items.length === 0 ? (
      <div className="text-center py-16 text-muted-foreground">
        {type === 'knowledge' ? <BookOpen className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" /> : <MessageCircle className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />}
        <p>{type === 'knowledge' ? '还没有发布知识' : '还没有发布帖子'}</p>
      </div>
    ) : (
      <div className="space-y-3">
        {items.map((item, i) => (
          <Card key={item.id} className="card-hover cursor-pointer animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}
            onClick={() => navigate(type === 'knowledge' ? `/zhizhiwu/${item.id}` : `/community/${item.id}`)}>
            <CardHeader className="p-4">
              <div className="flex items-center gap-2 mb-1.5">
                {'educationLevel' in item && (
                  <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary">
                    {EDUCATION_LEVELS.find(l => l.value === item.educationLevel)?.label}
                  </Badge>
                )}
                <Badge variant="outline" className="text-xs font-normal">{type === 'knowledge' ? (item as KnowledgeItem).subject : '帖子'}</Badge>
              </div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">{item.title}</CardTitle>
                {item.status && item.status !== 'published' && (
                  <Badge className={`text-xs font-normal border ${STATUS_COLORS[item.status] || ''}`}>
                    {STATUS_LABELS[item.status] || item.status}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {item.likesCount} 赞 · {item.commentsCount} 评论 · {new Date(item.createdAt).toLocaleDateString('zh-CN')}
              </p>
            </CardHeader>
          </Card>
        ))}
      </div>
    )

  return (
    <div className="max-w-3xl mx-auto">
      <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        返回
      </button>

      <Card className="mb-6 overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-primary/20 via-primary/10 to-accent/10" />
        <CardContent className="relative px-6 pb-6">
          <Avatar className="h-20 w-20 -mt-10 ring-4 ring-background border-0">
            <AvatarImage src={user.avatar} />
            <AvatarFallback className="text-2xl bg-primary text-primary-foreground font-bold">{user.username.slice(0, 2)}</AvatarFallback>
          </Avatar>
          <div className="mt-3">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-2xl font-bold font-heading">{user.username}</h1>
                <p className="text-sm text-muted-foreground mt-0.5">{user.bio}</p>
                <div className="flex items-center gap-1 text-sm mt-2">
                  <button className="hover:text-primary transition-colors" onClick={() => setFollowDialog({ open: true, mode: 'following' })}>
                    <span className="font-semibold">{followingCount}</span>
                    <span className="text-muted-foreground ml-0.5">关注</span>
                  </button>
                  <span className="text-border mx-1">|</span>
                  <button className="hover:text-primary transition-colors" onClick={() => setFollowDialog({ open: true, mode: 'followers' })}>
                    <span className="font-semibold">{followerCount}</span>
                    <span className="text-muted-foreground ml-0.5">粉丝</span>
                  </button>
                </div>
              </div>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => navigate('/settings')}>
                <Edit className="w-3.5 h-3.5" />编辑资料
              </Button>
            </div>
            {user.selfIntro && <p className="text-sm mt-3 leading-relaxed text-muted-foreground">{user.selfIntro}</p>}
            {user.goodAt && user.goodAt.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                <span className="text-xs text-muted-foreground mr-1">擅长：</span>
                {user.goodAt.map(s => <Badge key={s} variant="secondary" className="text-xs font-normal bg-primary/8 text-primary">{s}</Badge>)}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="bg-secondary/50 mb-6">
          <TabsTrigger value="knowledge" className="gap-1.5"><BookOpen className="w-3.5 h-3.5" />知识 ({knowledge.length})</TabsTrigger>
          <TabsTrigger value="posts" className="gap-1.5"><MessageCircle className="w-3.5 h-3.5" />帖子 ({posts.length})</TabsTrigger>
          <TabsTrigger value="bookmarks" className="gap-1.5"><Bookmark className="w-3.5 h-3.5" />收藏 ({bookmarks.length + bookmarkedPosts.length})</TabsTrigger>
          <TabsTrigger value="likes" className="gap-1.5"><Heart className="w-3.5 h-3.5" />点赞 ({likes.length + likedPosts.length})</TabsTrigger>
        </TabsList>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="animate-pulse ">
                <CardHeader className="space-y-2 p-5">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-full" />
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : error ? (
          <ErrorRetry message={error} onRetry={refetch} />
        ) : tab === 'knowledge' ? (
          renderContentCards(knowledge, 'knowledge')
        ) : tab === 'posts' ? (
          renderContentCards(posts, 'post')
        ) : tab === 'bookmarks' ? (
          (bookmarks.length === 0 && bookmarkedPosts.length === 0) ? (
            <div className="text-center py-16 text-muted-foreground">
              <Bookmark className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p>还没有收藏内容</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookmarks.map((item, i) => (
                <Card key={`bm-${item.id}`} className="card-hover cursor-pointer animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}
                  onClick={() => navigate(`/zhizhiwu/${item.id}`)}>
                  <CardHeader className="p-4">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary">
                        {EDUCATION_LEVELS.find(l => l.value === item.educationLevel)?.label}
                      </Badge>
                      <Badge variant="outline" className="text-xs font-normal">知识</Badge>
                    </div>
                    <CardTitle className="text-base">{item.title}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">{item.likesCount} 赞 · {item.commentsCount} 评论</p>
                  </CardHeader>
                </Card>
              ))}
              {bookmarkedPosts.map((post, i) => (
                <Card key={`bmp-${post.id}`} className="card-hover cursor-pointer animate-fade-in-up"
                  style={{ animationDelay: `${(bookmarks.length + i) * 60}ms` }}
                  onClick={() => navigate(`/community/${post.id}`)}>
                  <CardHeader className="p-4">
                    <div className="flex items-center gap-2 mb-1.5"><Badge variant="outline" className="text-xs font-normal">帖子</Badge></div>
                    <CardTitle className="text-base">{post.title}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">{post.likesCount} 赞 · {new Date(post.createdAt).toLocaleDateString('zh-CN')}</p>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )
        ) : (
          (likes.length === 0 && likedPosts.length === 0) ? (
            <div className="text-center py-16 text-muted-foreground">
              <Heart className="w-10 h-10 mx-auto text-muted-foreground/30 mb-3" />
              <p>还没有点赞内容</p>
              <p className="text-xs mt-1">点赞会在5天后自动清除</p>
            </div>
          ) : (
            <div className="space-y-3">
              {likes.map((item, i) => (
                <Card key={`lk-${item.id}`} className="card-hover cursor-pointer animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}
                  onClick={() => navigate(`/zhizhiwu/${item.id}`)}>
                  <CardHeader className="p-4">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Badge variant="secondary" className="text-xs font-normal bg-primary/8 text-primary">
                        {EDUCATION_LEVELS.find(l => l.value === item.educationLevel)?.label}
                      </Badge>
                      <Badge variant="outline" className="text-xs font-normal">知识</Badge>
                    </div>
                    <CardTitle className="text-base">{item.title}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">{item.likesCount} 赞 · {item.commentsCount} 评论</p>
                  </CardHeader>
                </Card>
              ))}
              {likedPosts.map((post, i) => (
                <Card key={`lp-${post.id}`} className="card-hover cursor-pointer animate-fade-in-up"
                  style={{ animationDelay: `${(likes.length + i) * 60}ms` }}
                  onClick={() => navigate(`/community/${post.id}`)}>
                  <CardHeader className="p-4">
                    <div className="flex items-center gap-2 mb-1.5"><Badge variant="outline" className="text-xs font-normal">帖子</Badge></div>
                    <CardTitle className="text-base">{post.title}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">{post.likesCount} 赞 · {new Date(post.createdAt).toLocaleDateString('zh-CN')}</p>
                  </CardHeader>
                </Card>
              ))}
            </div>
          )
        )}
      </Tabs>

      <EditProfileDialog open={editOpen} onClose={() => setEditOpen(false)} />
      <FollowListDialog open={followDialog.open} onClose={() => setFollowDialog({ ...followDialog, open: false })} userId={user.id} mode={followDialog.mode} />
    </div>
  )
}
