// ModuleRecommendBar — 各模块页顶部横滑推荐条
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAgentStore } from '@/store/agentStore'
import { useAuthStore } from '@/store/authStore'
import { AGENT_REASON_ICONS } from '@/types'

interface ModuleRecommendBarProps {
  module: 'knowledge' | 'community' | 'collaboration' | 'news'
}

const MODULE_NAMES: Record<string, string> = {
  knowledge: '知无涯',
  community: '社区',
  collaboration: '协作',
  news: '资讯',
}

export function ModuleRecommendBar({ module }: ModuleRecommendBarProps) {
  const { recommendations, recommendationsLoading, fetchRecommendations } = useAgentStore()
  const isLoggedIn = useAuthStore(s => !!s.user)
  const navigate = useNavigate()

  useEffect(() => {
    if (isLoggedIn) {
      fetchRecommendations(module).catch(() => {})
    }
  }, [module, isLoggedIn, fetchRecommendations])

  // 游客不显示
  if (!isLoggedIn) return null
  if (!recommendationsLoading && recommendations.length === 0) return null

  const handleClick = (item: typeof recommendations[0]) => {
    const typePath =
      item.contentType === 'knowledge' ? 'zhizhiwu' :
      item.contentType === 'community' ? 'community' :
      item.contentType === 'collaboration' ? 'collaboration' : 'news'
    navigate(`/${typePath}/${item.id}`)
  }

  return (
    <div className="mb-6">
      <h3 className="text-sm font-medium text-muted-foreground/80 mb-3 flex items-center gap-1.5">
        📚 为你推荐（{MODULE_NAMES[module]}）
      </h3>
      {recommendationsLoading ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="w-56 h-28 rounded-xl bg-muted/50 animate-pulse shrink-0" />
          ))}
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
          {recommendations.slice(0, 5).map((item) => (
            <button
              key={item.id}
              onClick={() => handleClick(item)}
              className="w-56 shrink-0 text-left rounded-xl border border-border/60 bg-card/90 hover:bg-card hover:border-primary/20 hover:shadow-sm transition-all p-3.5"
            >
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="text-xs">{AGENT_REASON_ICONS[item.reasonType] || '📌'}</span>
                <span className="text-[10px] text-muted-foreground/60 truncate">{item.reason}</span>
              </div>
              <p className="text-sm font-medium line-clamp-2 leading-snug">{item.title}</p>
              <p className="text-[11px] text-muted-foreground/60 mt-1.5 line-clamp-1">{item.summary}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
