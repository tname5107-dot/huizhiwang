import { Outlet, useLocation, Link } from 'react-router-dom'
import { Header } from './Header'

export function AppLayout() {
  const location = useLocation()

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="container mx-auto max-w-6xl px-4 py-8" key={location.pathname}>
          <Outlet />
        </div>
      </main>
      <footer className="border-t bg-secondary/30">
        <div className="container mx-auto max-w-6xl px-4 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">汇知网</span>
              <span>— 让知识自由流动</span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/#copyright" className="hover:text-foreground transition-colors">内容规范</Link>
              <span>&copy; {new Date().getFullYear()}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
