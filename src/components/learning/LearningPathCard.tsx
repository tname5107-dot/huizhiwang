// LearningPathCard — 学习路径摘要卡片
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import {
  BookOpen, Clock, ChevronRight, CheckCircle2, Circle, MoreHorizontal,
} from 'lucide-react'
import type { LearningPath } from '@/store/learningPathStore'

const DIFFICULTY_MAP: Record<string, { label: string; color: string }> = {
  beginner: { label: '入门', color: 'bg-[#00FF88]/[0.12] text-[#00CC6A] dark:bg-[#00FF88]/[0.15] dark:text-[#33FFA0]' },
  intermediate: { label: '中级', color: 'bg-[#00E5FF]/[0.12] text-[#0088CC] dark:bg-[#00E5FF]/[0.15] dark:text-[#33DDFF]' },
  advanced: { label: '进阶', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' },
}

const TYPE_ICONS: Record<string, string> = {
  concept: '📖',
  skill: '🛠️',
  resource: '📦',
}

interface Props {
  path: LearningPath
  onArchive?: (id: string) => void
  onDelete?: (id: string) => void
  compact?: boolean
  onClick?: () => void
}

export function LearningPathCard({ path, onArchive, onDelete, compact, onClick }: Props) {
  const navigate = useNavigate()
  const totalMinutes = path.nodes.reduce((sum, n) => sum + n.estimatedMinutes, 0)
  const progress = path.nodes.length > 0
    ? Math.round((path.progress.completedNodes.length / path.nodes.length) * 100)
    : 0
  const diff = DIFFICULTY_MAP[path.difficulty] || DIFFICULTY_MAP.intermediate

  const handleClick = () => {
    if (onClick) { onClick(); return }
    navigate(`/learning-dashboard?path=${path.id}`)
  }

  return (
    <div
      className={cn(
        'border rounded-lg bg-card hover:shadow-sm transition-shadow cursor-pointer',
        compact ? 'p-3' : 'p-4'
      )}
      onClick={handleClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <BookOpen className="w-4 h-4 text-primary shrink-0" />
            <h3 className="font-medium text-sm truncate">{path.title}</h3>
          </div>
          {!compact && path.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{path.description}</p>
          )}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className={cn('text-[10px] px-1.5 py-0', diff.color)}>
              {diff.label}
            </Badge>
            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {totalMinutes >= 60
                ? `${Math.round(totalMinutes / 60)}小时${totalMinutes % 60 > 0 ? `${totalMinutes % 60}分` : ''}`
                : `${totalMinutes}分钟`}
            </span>
            <span className="text-[10px] text-muted-foreground">
              {path.nodes.length} 个节点
            </span>
          </div>

          {/* Progress bar */}
          <div className="mt-2.5 space-y-1">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span>学习进度</span>
              <span>{progress}%</span>
            </div>
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        {!compact && (
          <div className="flex items-center gap-1 shrink-0">
            {path.status === 'active' && onArchive && (
              <Button variant="ghost" size="icon" className="h-7 w-7"
                onClick={e => { e.stopPropagation(); onArchive(path.id) }}>
                <MoreHorizontal className="w-3.5 h-3.5" />
              </Button>
            )}
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Node summary (compact) */}
      {compact && path.nodes.length > 0 && (
        <div className="flex items-center gap-0.5 mt-2">
          {path.nodes.slice(0, 6).map((node, i) => (
            <div key={node.id} className="flex items-center gap-0.5">
              {i > 0 && <div className="w-3 h-px bg-border" />}
              <span
                className={cn(
                  'text-[10px] w-5 h-5 rounded-full flex items-center justify-center',
                  path.progress.completedNodes.includes(node.id)
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary text-muted-foreground'
                )}
              >
                {path.progress.completedNodes.includes(node.id)
                  ? <CheckCircle2 className="w-3 h-3" />
                  : TYPE_ICONS[node.type] || <Circle className="w-3 h-3" />}
              </span>
            </div>
          ))}
          {path.nodes.length > 6 && (
            <span className="text-[10px] text-muted-foreground ml-1">+{path.nodes.length - 6}</span>
          )}
        </div>
      )}
    </div>
  )
}
