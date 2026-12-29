import { Outlet, Link, useLocation } from 'react-router-dom'
import { Shield, FileCheck, Hash, Ban, Megaphone, Landmark, BarChart3 } from 'lucide-react'

const SIDEBAR_ITEMS = [
  { path: '/admin/analytics', label: '数据看板', icon: BarChart3 },
  { path: '/admin/review', label: '审核队列', icon: FileCheck },
  { path: '/admin/announcements', label: '公告管理', icon: Megaphone },
  { path: '/admin/keywords', label: '关键词管理', icon: Hash },
  { path: '/admin/forbidden-items', label: '禁止项管理', icon: Ban },
  { path: '/admin/figures', label: '名人管理', icon: Landmark },
]

export function AdminLayout() {
  const location = useLocation()

  return (
    <div className="flex gap-6">
      <aside className="w-56 shrink-0">
        <div className="flex items-center gap-2 mb-4 px-2">
          <Shield className="w-5 h-5 text-primary" />
          <span className="font-semibold text-sm">管理后台</span>
        </div>
        <nav className="space-y-1">
          {SIDEBAR_ITEMS.map(item => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                location.pathname.startsWith(item.path)
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
    </div>
  )
}
