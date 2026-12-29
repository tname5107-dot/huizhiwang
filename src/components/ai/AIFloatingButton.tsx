// AIFloatingButton — floating chat button with agent badge + menu
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { MessageCircle, X, BarChart3 } from 'lucide-react'
import { AIChatPanel } from './AIChatPanel'
import { useAgentStore } from '@/store/agentStore'
import { useAuthStore } from '@/store/authStore'
import type { AiModule } from '@/types'

interface AIFloatingButtonProps {
  module?: AiModule
}

export function AIFloatingButton({ module }: AIFloatingButtonProps) {
  const [open, setOpen] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const { unreadCount, fetchUnreadCount } = useAgentStore()
  const isLoggedIn = useAuthStore(s => !!s.user)
  const navigate = useNavigate()

  useEffect(() => {
    if (isLoggedIn) {
      fetchUnreadCount().catch(() => {})
      // Poll every 60s
      const interval = setInterval(() => fetchUnreadCount().catch(() => {}), 60000)
      return () => clearInterval(interval)
    }
  }, [isLoggedIn, fetchUnreadCount])

  return (
    <>
      {/* Floating button with badge */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
        {/* Quick menu */}
        {showMenu && (
          <div className="bg-card border border-border/60 rounded-xl shadow-lg p-1.5 flex flex-col gap-0.5 min-w-[160px]">
            <button
              onClick={() => { navigate('/learning-dashboard'); setShowMenu(false) }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-muted transition-colors text-left"
            >
              <BarChart3 className="w-4 h-4 text-primary/70" />
              <span>📊 学习报告</span>
              {unreadCount > 0 && (
                <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-chart-1 text-chart-1-foreground">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              onClick={() => { setOpen(true); setShowMenu(false) }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm hover:bg-muted transition-colors text-left"
            >
              <MessageCircle className="w-4 h-4 text-primary/70" />
              <span>💬 AI 问答</span>
            </button>
          </div>
        )}

        <button
          onClick={() => setShowMenu(!showMenu)}
          onDoubleClick={() => { setOpen(!open); setShowMenu(false) }}
          className="relative w-12 h-12 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center"
          title="AI 助手"
        >
          {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
          {/* Unread badge */}
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-chart-1 text-white text-[10px] font-bold flex items-center justify-center shadow">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Chat panel overlay */}
      {open && (
        <div className="fixed bottom-20 right-6 z-50 w-[380px] max-w-[calc(100vw-2rem)] h-[520px] max-h-[60vh] rounded-xl border border-border/60 bg-card shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-border/50 bg-card/80 backdrop-blur">
            <h3 className="text-sm font-heading font-medium">
              AI 问答助手{module ? ` · ${module === 'knowledge' ? '知无涯' : module === 'community' ? '社区' : module === 'collaboration' ? '协作' : '资讯'}` : ''}
            </h3>
            <button
              onClick={() => setOpen(false)}
              className="p-1 rounded-md hover:bg-muted transition-colors"
            >
              <X className="w-4 h-4 text-muted-foreground/65" />
            </button>
          </div>
          <AIChatPanel module={module} compact />
        </div>
      )}
    </>
  )
}
