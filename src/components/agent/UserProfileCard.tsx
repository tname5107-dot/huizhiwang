// UserProfileCard — 学习仪表盘：标签云 + 活跃度条 + 连续天数
import { useEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import { useAgentStore } from '@/store/agentStore'
import { cn } from '@/lib/utils'

export function UserProfileCard() {
  const { profile, profileLoading, fetchProfile, refreshProfile } = useAgentStore()

  useEffect(() => {
    fetchProfile().catch(() => {})
  }, [fetchProfile])

  if (profileLoading) {
    return (
      <div className="rounded-xl border border-border/60 bg-card p-5 space-y-3 animate-pulse">
        <div className="h-4 bg-muted rounded w-1/3" />
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-6 w-14 bg-muted rounded-full" />
          ))}
        </div>
        <div className="h-3 bg-muted rounded w-2/3" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="rounded-xl border border-border/60 bg-card p-5">
        <p className="text-sm text-muted-foreground/60">开始学习以生成你的画像</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-border/60 bg-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-heading font-medium">📊 学习画像</h3>
        <button
          onClick={() => refreshProfile().catch(() => {})}
          className="p-1 rounded-md hover:bg-muted transition-colors"
          title="刷新画像"
        >
          <RefreshCw className="w-3.5 h-3.5 text-muted-foreground/60" />
        </button>
      </div>

      {/* 兴趣标签 */}
      <div className="mb-4">
        <p className="text-xs text-muted-foreground/60 mb-2">兴趣标签</p>
        <div className="flex flex-wrap gap-1.5">
          {profile.interestTags.length > 0 ? profile.interestTags.map((tag) => (
            <span
              key={tag}
              className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary/80 border border-primary/15"
            >
              {tag}
            </span>
          )) : (
            <span className="text-xs text-muted-foreground/50">暂无标签</span>
          )}
        </div>
      </div>

      {/* 知识缺口 */}
      {profile.knowledgeGaps.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-muted-foreground/60 mb-2">知识缺口</p>
          <div className="flex flex-wrap gap-1.5">
            {profile.knowledgeGaps.map((gap) => (
              <span
                key={gap}
                className="text-xs px-2 py-0.5 rounded-full bg-chart-1/10 text-chart-1/80 border border-chart-1/15"
              >
                {gap}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 活跃度 */}
      <div className="mb-3">
        <p className="text-xs text-muted-foreground/60 mb-1.5">活跃度</p>
        <div className="h-2 bg-muted/50 rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              profile.activityLevel > 0.6 ? 'bg-chart-3' :
              profile.activityLevel > 0.3 ? 'bg-chart-4' : 'bg-chart-1'
            )}
            style={{ width: `${Math.round(profile.activityLevel * 100)}%` }}
          />
        </div>
      </div>

      {/* 统计 */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground/60">
        <span>💬 {profile.totalQuestions} 次提问</span>
        <span>📝 {profile.totalConversations} 次对话</span>
        {profile.streakDays > 1 && (
          <span className="text-chart-5">🔥 连续 {profile.streakDays} 天</span>
        )}
      </div>
    </div>
  )
}
