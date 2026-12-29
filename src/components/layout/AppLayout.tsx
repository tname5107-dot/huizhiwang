import { useEffect } from 'react'
import { Outlet, useLocation, Link, useNavigate } from 'react-router-dom'
import { Header } from './Header'
import { useAuthStore } from '@/store/authStore'
import { PageTransition } from '@/animations'

export function AppLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const logout = useAuthStore(s => s.logout)

  useEffect(() => {
    const handler = () => {
      logout()
      navigate('/login')
    }
    window.addEventListener('auth:expired', handler)
    return () => window.removeEventListener('auth:expired', handler)
  }, [logout, navigate])

  return (
    <div className="min-h-screen flex flex-col bg-background relative">
      <Header />
      <main className="flex-1 relative z-[1]">
        <div className="container mx-auto max-w-6xl px-4 lg:px-6 py-6 lg:py-8" key={location.pathname}>
          <PageTransition>
            <Outlet />
          </PageTransition>
        </div>
      </main>
      <footer className="relative z-[1] border-t border-border bg-[#0d2326] text-white/75">
        <div className="container mx-auto max-w-6xl px-4 py-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/12 text-sm font-bold text-white">
                汇
              </span>
              <div>
                <span className="font-heading text-base font-semibold text-white">汇知网</span>
                <p className="mt-0.5 text-xs text-white/55">化学学习台 · 让知识自由流动</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-[13px]">
              <Link to="/learn" className="transition-colors hover:text-white">知识讲解</Link>
              <Link to="/learn?tab=practice" className="transition-colors hover:text-white">分节练习</Link>
              <Link to="/materials" className="transition-colors hover:text-white">专题资料</Link>
              <Link to="/#copyright" className="transition-colors hover:text-white">内容规范</Link>
            </div>
          </div>
          <div className="mt-6 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between">
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white/80"
            >
              湘ICP备2026024294号-1
            </a>
            <span>&copy; {new Date().getFullYear()} 汇知网</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
