import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useAuthStore } from '@/store/authStore'
import { BookOpen, Upload, MessageCircle, Bell, Users, User, LogOut, Home, Handshake, Newspaper, Shield, Search, Flag } from 'lucide-react'

const NAV_ITEMS = [
  { path: '/', label: '首页', icon: Home },
  { path: '/zhizhiwu', label: '知无涯', icon: BookOpen },
  { path: '/news', label: '资讯', icon: Newspaper },
  { path: '/community', label: '社区', icon: Users },
  { path: '/collaboration', label: '协作', icon: Handshake },
]

export function Header() {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [notifCount, setNotifCount] = useState(0)
  const [msgCount, setMsgCount] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searchOpen, setSearchOpen] = useState(false)
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    if (!user) return
    fetch('/api/notifications/unread-count')
      .then(r => r.json())
      .then(data => setNotifCount(data.count))
      .catch(() => {})
    fetch('/api/messages')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setMsgCount(1)
        }
      })
      .catch(() => {})
  }, [user, location.pathname])

  // Debounced search
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults([])
      setSearchOpen(false)
      return
    }
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}&limit=5`)
        const data = await res.json()
        setSearchResults(data.items || [])
        setSearchOpen(true)
      } catch { setSearchResults([]) }
      setSearching(false)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/'
    return location.pathname.startsWith(path)
  }

  const handleLogout = () => {
    fetch('/api/auth/logout', { method: 'POST' }).finally(() => {
      logout()
      navigate('/')
    })
  }

  return (
    <header className="sticky top-0 z-50 border-b bg-background/90 backdrop-blur-md">
      <div className="container mx-auto max-w-6xl flex items-center justify-between h-14 px-4">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 font-bold text-lg tracking-tight group shrink-0">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary text-primary-foreground group-hover:scale-105 transition-transform">
              <BookOpen className="w-4 h-4" />
            </span>
            <span className="hidden sm:inline bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              汇知网
            </span>
          </Link>
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map(item => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md transition-colors ${
                  isActive(item.path)
                    ? 'bg-primary/8 text-primary font-medium'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                }`}
              >
                <item.icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>

        {/* Global search */}
        <div className="hidden md:block relative flex-1 max-w-xs mx-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="全站搜索..."
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' && searchQuery.trim()) { setSearchOpen(false); navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`) } }}
              onFocus={() => { if (searchResults.length > 0) setSearchOpen(true) }}
              onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
              className="pl-9 pr-3 h-8 text-sm bg-secondary/20 border-0 rounded-full"
            />
            {searching && <div className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />}
          </div>

          {searchOpen && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-popover border shadow-xl rounded-xl overflow-hidden z-50">
              {searchResults.map((item: any) => {
                const typeLabel: Record<string, string> = { knowledge: '知无涯', community: '社区', collaboration: '协作', news: '资讯' }
                const typePath: Record<string, string> = { knowledge: 'zhizhiwu', community: 'community', collaboration: 'collaboration', news: 'news' }
                return (
                  <button
                    key={item.id}
                    className="w-full text-left px-4 py-2.5 hover:bg-secondary/30 transition-colors flex items-center gap-3"
                    onMouseDown={(e: React.MouseEvent) => { e.preventDefault(); setSearchOpen(false); setSearchQuery(''); navigate(`/${typePath[item.contentType]}/${item.id}`) }}
                  >
                    <Badge variant="secondary" className="text-[10px] font-normal shrink-0 bg-primary/8 text-primary">
                      {typeLabel[item.contentType] || item.contentType}
                    </Badge>
                    <span className="text-sm truncate">{item.title}</span>
                  </button>
                )
              })}
              <button
                className="w-full text-center px-4 py-2 text-xs text-primary hover:bg-secondary/30 transition-colors border-t"
                onMouseDown={(e: React.MouseEvent) => { e.preventDefault(); setSearchOpen(false); setSearchQuery(''); navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`) }}
              >
                查看全部结果 →
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {user && (
            <>
              {/* Upload */}
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" size="sm" className="gap-1" tabIndex={-1} />}>
                  <Upload className="w-4 h-4" />
                  <span className="hidden sm:inline">发布</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => navigate('/upload')} className="gap-2 cursor-pointer">
                    <BookOpen className="w-4 h-4" />
                    发布知识到知无涯
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/upload/community')} className="gap-2 cursor-pointer">
                    <Users className="w-4 h-4" />
                    发布帖子到社区
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/upload/collaboration')} className="gap-2 cursor-pointer">
                    <Handshake className="w-4 h-4" />
                    发布协作信息
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/upload/news')} className="gap-2 cursor-pointer">
                    <Newspaper className="w-4 h-4" />
                    发布资讯
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Messages */}
              <Button variant="ghost" size="icon" onClick={() => navigate('/messages')} className="relative">
                <MessageCircle className="w-4 h-4" />
                {msgCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-primary rounded-full" />
                )}
              </Button>

              {/* Notifications */}
              <Button variant="ghost" size="icon" className="relative" onClick={() => navigate('/notifications')}>
                <Bell className="w-4 h-4" />
                {notifCount > 0 && (
                  <Badge className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center p-0 text-[10px] bg-destructive text-destructive-foreground rounded-full">
                    {notifCount}
                  </Badge>
                )}
              </Button>
            </>
          )}

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger>
                <Avatar className="h-8 w-8 cursor-pointer ring-2 ring-transparent hover:ring-primary/30 transition-all">
                  <AvatarImage src={user.avatar} />
                  <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
                    {user.username.slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-3 py-2">
                  <p className="text-sm font-medium">{user.username}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{user.bio || '知识探索者'}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/profile')} className="gap-2 cursor-pointer">
                  <User className="w-4 h-4" />
                  个人主页
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/messages')} className="gap-2 cursor-pointer">
                  <MessageCircle className="w-4 h-4" />
                  私信
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/profile/reports')} className="gap-2 cursor-pointer">
                  <Flag className="w-4 h-4" />
                  举报与申诉
                </DropdownMenuItem>
                {user.role === 'admin' && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate('/admin')} className="gap-2 cursor-pointer">
                      <Shield className="w-4 h-4" />
                      管理后台
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="gap-2 text-destructive cursor-pointer">
                  <LogOut className="w-4 h-4" />
                  退出登录
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button size="sm" onClick={() => navigate('/login')}>
              登录
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
