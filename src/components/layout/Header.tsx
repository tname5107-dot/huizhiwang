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
import { Badge } from '@/components/ui/badge'
import { useAuthStore } from '@/store/authStore'
import { useThemeStore } from '@/store/themeStore'
import {
  MessageCircle,
  Bell,
  Users,
  User,
  LogOut,
  Shield,
  Flag,
  Moon,
  Sun,
  Menu,
  X,
  BookOpen,
  PenLine,
  ClipboardCheck,
  MessageCircleQuestion,
  BookMarked,
} from 'lucide-react'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { LEARN_TABS, normalizeLearnTab, type LearnTabKey } from '@/lib/learnTabs'

// 一级导航只保留「化学」一个入口，四段为 知识讲解 / 分节练习 / 模拟考试 / 化学答疑
const TAB_ICONS: Record<LearnTabKey, typeof BookOpen> = {
  knowledge: BookOpen,
  practice: PenLine,
  exam: ClipboardCheck,
  qa: MessageCircleQuestion,
}

const CHEM_SEGMENTS = LEARN_TABS.map(tab => ({ ...tab, icon: TAB_ICONS[tab.key] }))

const CHEM_PATHS = ['/learn', '/materials', '/dev/chem-demo']

/** 顶部一级导航：学习台三段 + 资料库，直接可点 */
const NAV_LINKS = [
  {
    label: '知识讲解',
    path: '/learn',
    icon: BookOpen,
    isActive: (pathname: string, tab: string) => pathname.startsWith('/learn') && tab !== 'practice',
  },
  {
    label: '分节练习',
    path: '/learn?tab=practice',
    icon: PenLine,
    isActive: (pathname: string, tab: string) => pathname.startsWith('/learn') && tab === 'practice',
  },
  {
    label: '专题资料',
    path: '/materials',
    icon: BookMarked,
    isActive: (pathname: string) => pathname.startsWith('/materials'),
  },
]

export function Header() {
  const { user, logout } = useAuthStore()
  const { theme, toggle } = useThemeStore()
  const navigate = useNavigate()
  const location = useLocation()
  const [notifCount, setNotifCount] = useState(0)
  const [msgCount, setMsgCount] = useState(0)
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!user) return
    fetch('/api/notifications/unread-count')
      .then(r => r.json())
      .then(data => setNotifCount(data.count))
      .catch(() => {})
    fetch('/api/messages')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) setMsgCount(1)
      })
      .catch(() => {})
  }, [user, location.pathname])

  const isChemActive = CHEM_PATHS.some(p => location.pathname.startsWith(p))
  const currentTab = normalizeLearnTab(new URLSearchParams(location.search).get('tab'))
  const isSegmentActive = (key: string) => isChemActive && currentTab === key

  const handleLogout = () => {
    fetch('/api/auth/logout', { method: 'POST' }).finally(() => {
      logout()
      navigate('/')
    })
  }

  return (
    <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
    <header
      className={`sticky top-0 z-50 border-b backdrop-blur-xl transition-all duration-300 ${
        scrolled
          ? 'border-border bg-background/92 shadow-[var(--shadow-sm)]'
          : 'border-transparent bg-background/80'
      }`}
    >
      <div className="container mx-auto flex h-15 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-6">
          {/* Hamburger — mobile only */}
          <SheetTrigger className="lg:hidden shrink-0" render={
            <Button variant="ghost" size="icon" aria-label="菜单">
              <Menu className="w-5 h-5" />
            </Button>
          } />

          <Link to="/" className="flex items-center gap-2.5 font-bold text-lg tracking-tight group shrink-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[image:var(--gradient-primary)] text-sm font-bold text-white shadow-sm transition-all duration-200 group-hover:-translate-y-px group-hover:shadow-md">
              汇
            </span>
            <span className="hidden sm:inline font-heading tracking-tight text-foreground text-lg">
              汇知网
            </span>
          </Link>

          {/* 一级导航：直接给出三个主入口，不再藏进下拉 */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map(link => {
              const active = link.isActive(location.pathname, currentTab)
              return (
                <Link
                  key={link.label}
                  to={link.path}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[14px] transition-colors',
                    active
                      ? 'bg-secondary font-medium text-foreground'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                  )}
                >
                  <link.icon className="h-4 w-4" />
                  {link.label}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1">
          {user && (
            <>
              <Button variant="ghost" size="icon" onClick={() => navigate('/friends')} className="relative" aria-label="好友">
                <Users className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => navigate('/messages')} className="relative" aria-label="私信">
                <MessageCircle className="w-4 h-4" />
                {msgCount > 0 && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-primary rounded-full" />}
              </Button>
              <Button variant="ghost" size="icon" className="relative" onClick={() => navigate('/notifications')} aria-label="通知">
                <Bell className="w-4 h-4" />
                {notifCount > 0 && (
                  <Badge className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center p-0 text-xs bg-destructive text-destructive-foreground rounded-full">
                    {notifCount}
                  </Badge>
                )}
              </Button>
            </>
          )}

          <Button variant="ghost" size="icon" onClick={toggle} title={theme === 'dark' ? '切换亮色模式' : '切换暗色模式'}>
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger>
                <Avatar className="h-8 w-8 cursor-pointer ring-2 ring-transparent hover:ring-primary/30 transition-all">
                  <AvatarImage src={user.avatar} />
                  <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">{user.username.slice(0, 2)}</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-3 py-2">
                  <p className="text-sm font-medium">{user.username}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{user.bio || '化学学习者'}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/profile')} className="gap-2 cursor-pointer"><User className="w-4 h-4" />个人主页</DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/messages')} className="gap-2 cursor-pointer"><MessageCircle className="w-4 h-4" />私信</DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/friends')} className="gap-2 cursor-pointer"><Users className="w-4 h-4" />好友</DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/profile/reports')} className="gap-2 cursor-pointer"><Flag className="w-4 h-4" />举报与申诉</DropdownMenuItem>
                {user.role === 'admin' && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate('/admin')} className="gap-2 cursor-pointer"><Shield className="w-4 h-4" />管理后台</DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="gap-2 text-destructive cursor-pointer"><LogOut className="w-4 h-4" />退出登录</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button size="sm" onClick={() => navigate('/login')}>登录</Button>
          )}
        </div>
      </div>
    </header>

      {/* Mobile navigation drawer */}
        <SheetContent side="left" className="w-[280px] p-0 overflow-y-auto" showCloseButton={false}>
          {/* Header with close button */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border/60">
            <Link to="/" className="flex items-center gap-2" onClick={() => setMobileMenuOpen(false)}>
              <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary text-white font-bold text-sm">
                汇
              </span>
              <span className="font-heading tracking-tight text-foreground text-lg">汇知网</span>
            </Link>
            <Button variant="ghost" size="icon-sm" onClick={() => setMobileMenuOpen(false)} aria-label="关闭菜单">
              <X className="w-4 h-4" />
            </Button>
          </div>

          {/* 化学四段 */}
          <div className="px-3 py-2 space-y-0.5">
            <p className="px-3 py-1.5 text-[0.7rem] font-medium text-muted-foreground uppercase tracking-wider">化学</p>
            {CHEM_SEGMENTS.map(segment => {
              const Icon = segment.icon
              if (segment.soon) {
                return (
                  <div
                    key={segment.key}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground/60 cursor-not-allowed"
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <div className="flex flex-col leading-tight">
                      <span className="flex items-center gap-1.5">
                        {segment.label}
                        <span className="rounded bg-muted px-1 py-px text-[10px]">即将上线</span>
                      </span>
                      <span className="text-[0.7rem] text-muted-foreground/60">{segment.desc}</span>
                    </div>
                  </div>
                )
              }
              return (
                <Link
                  key={segment.key}
                  to={segment.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
                    isSegmentActive(segment.key)
                      ? 'bg-primary/8 text-primary font-medium'
                      : 'text-foreground hover:bg-secondary/50'
                  )}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <div className="flex flex-col leading-tight">
                    <span>{segment.label}</span>
                    <span className="text-[0.7rem] text-muted-foreground">{segment.desc}</span>
                  </div>
                </Link>
              )
            })}
          </div>

          {/* User section */}
          {user ? (
            <>
              <div className="mx-3 my-1"><div className="tech-divider !my-0" /></div>
              <div className="px-3 py-2 space-y-0.5">
                <Link to="/friends" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-secondary/50 transition-colors">
                  <Users className="w-5 h-5 shrink-0" />好友
                </Link>
                <Link to="/messages" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-secondary/50 transition-colors">
                  <MessageCircle className="w-5 h-5 shrink-0" />私信
                  {msgCount > 0 && <span className="ml-auto w-2 h-2 bg-primary rounded-full" />}
                </Link>
                <Link to="/notifications" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-secondary/50 transition-colors">
                  <Bell className="w-5 h-5 shrink-0" />通知
                  {notifCount > 0 && (
                    <Badge className="ml-auto text-xs bg-destructive text-destructive-foreground rounded-full">{notifCount}</Badge>
                  )}
                </Link>
                <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-secondary/50 transition-colors">
                  <User className="w-5 h-5 shrink-0" />个人主页
                </Link>
                {user.role === 'admin' && (
                  <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-secondary/50 transition-colors">
                    <Shield className="w-5 h-5 shrink-0" />管理后台
                  </Link>
                )}
              </div>
              <div className="mx-3 my-1"><div className="tech-divider !my-0" /></div>
              <div className="px-3 py-2 space-y-0.5">
                <button onClick={toggle} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-foreground hover:bg-secondary/50 transition-colors w-full text-left">
                  {theme === 'dark' ? <Sun className="w-5 h-5 shrink-0" /> : <Moon className="w-5 h-5 shrink-0" />}
                  {theme === 'dark' ? '切换亮色模式' : '切换暗色模式'}
                </button>
                <button onClick={() => { setMobileMenuOpen(false); handleLogout() }} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-destructive hover:bg-destructive/5 transition-colors w-full text-left">
                  <LogOut className="w-5 h-5 shrink-0" />退出登录
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="mx-3 my-1"><div className="tech-divider !my-0" /></div>
              <div className="px-5 py-3">
                <Button className="w-full" onClick={() => { setMobileMenuOpen(false); navigate('/login') }}>登录 / 注册</Button>
              </div>
            </>
          )}
        </SheetContent>
    </Sheet>
  )
}
