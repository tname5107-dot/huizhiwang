// RecommendationList — 推荐卡片列表，带推荐理由标签
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAgentStore } from '@/store/agentStore'
import { AGENT_REASON_ICONS, AGENT_REASON_COLORS } from '@/types'
import { cn } from '@/lib/utils'

export function RecommendationList() {
  const { recommendations, recommendationsLoading, fetchRecommendations } = useAgentStore()
  const navigate = useNavigate()

  useEffect(() => {
    fetchRecommendations().catch(() => {})
  }, [fetchRecommendations])

  const handleClick = (item: typeof recommendations[0]) => {
    const typePath =
      item.contentType === 'knowledge' ? 'zhizhiwu' :
      item.contentType === 'community' ? 'community' :
      item.contentType === 'collaboration' ? 'collaboration' : 'news'
    navigate(`/${typePath}/${item.id}`)
  }

  return (
    <div className="rounded-xl border border-border/60 bg-card p-5">
      <h3 className="text-sm font-heading font-medium mb-4">📚 为你推荐</h3>

      {recommendationsLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 rounded-lg bg-muted/50 animate-pulse" />
          ))}
        </div>
      ) : recommendations.length === 0 ? (
        <p className="text-sm text-muted-foreground/60">暂无推荐内容，开始学习以获取个性化推荐</p>
      ) : (
        <div className="space-y-3">
          {recommendations.map((item) => (
            <button
              key={item.id}
              onClick={() => handleClick(item)}
              className="w-full text-left rounded-lg border border-border/40 hover:border-primary/20 hover:bg-muted/30 transition-all p-3"
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-xs">{AGENT_REASON_ICONS[item.reasonType] || '📌'}</span>
                <span className={cn(
                  'text-[10px] px-1.5 py-0.5 rounded border',
                  AGENT_REASON_COLORS[item.reasonType] || 'bg-muted text-muted-foreground border-border/40'
                )}>
                  {item.reason}
                </span>
              </div>
              <p className="text-sm font-medium line-clamp-2">{item.title}</p>
              <p className="text-xs text-muted-foreground/60 mt-1 line-clamp-2">{item.summary}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
