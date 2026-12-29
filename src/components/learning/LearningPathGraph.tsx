// LearningPathGraph — 学习路径树形可视化
import { useState, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { CheckCircle2, Circle, Lock, Play, Clock, ExternalLink } from 'lucide-react'
import type { LearningPath, PathNode } from '@/store/learningPathStore'

interface Props {
  path: LearningPath
  onToggleNode: (nodeId: string) => void
  interactive?: boolean
  className?: string
}

const TYPE_STYLES: Record<string, { bg: string; border: string; icon: string }> = {
  concept: { bg: 'bg-[#00E5FF]/[0.06] dark:bg-[#00E5FF]/[0.15]', border: 'border-[#00E5FF]/30 dark:border-[#00E5FF]/30', icon: '📖' },
  skill: { bg: 'bg-[#F59E0B]/10 dark:bg-[#F59E0B]/15', border: 'border-[#F59E0B]/30 dark:border-[#F59E0B]/30', icon: '🛠️' },
  resource: { bg: 'bg-[#00FF88]/[0.06] dark:bg-[#00FF88]/[0.15]/30', border: 'border-[#00FF88]/30 dark:border-[#00FF88]/30', icon: '📦' },
}

const TYPE_LABELS: Record<string, string> = {
  concept: '概念',
  skill: '技能',
  resource: '资源',
}

/**
 * 按拓扑排序排列节点（从根到叶）
 */
function topologicalSort(path: LearningPath): PathNode[] {
  const nodeMap = new Map(path.nodes.map(n => [n.id, n]))
  const inDegree = new Map<string, number>()
  const adjacency = new Map<string, string[]>()

  for (const n of path.nodes) {
    inDegree.set(n.id, 0)
    adjacency.set(n.id, [])
  }

  for (const e of path.edges) {
    if (nodeMap.has(e.source) && nodeMap.has(e.target) && e.relation === 'prerequisite') {
      adjacency.get(e.source)?.push(e.target)
      inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1)
    }
  }

  // BFS topological sort
  const sorted: PathNode[] = []
  const queue = path.nodes.filter(n => (inDegree.get(n.id) || 0) === 0)

  // If no nodes with zero in-degree (cycle or no prereq edges), use original order
  if (queue.length === 0) return [...path.nodes]

  while (queue.length > 0) {
    // Sort queue by original index for stability
    queue.sort((a, b) => path.nodes.findIndex(n => n.id === a.id) - path.nodes.findIndex(n => n.id === b.id))
    const node = queue.shift()!
    sorted.push(node)
    for (const next of adjacency.get(node.id) || []) {
      const newDegree = (inDegree.get(next) || 1) - 1
      inDegree.set(next, newDegree)
      if (newDegree === 0) queue.push(nodeMap.get(next)!)
    }
  }

  // Add remaining nodes
  for (const n of path.nodes) {
    if (!sorted.find(s => s.id === n.id)) sorted.push(n)
  }

  return sorted
}

/**
 * 找出节点的前置依赖是否都已完成
 */
function getNodeState(node: PathNode, path: LearningPath, sortedNodes: PathNode[]): 'locked' | 'available' | 'completed' {
  if (path.progress.completedNodes.includes(node.id)) return 'completed'

  const prerequisites = path.edges.filter(
    e => e.target === node.id && e.relation === 'prerequisite'
  )

  if (prerequisites.length === 0) return 'available'

  const allDone = prerequisites.every(p =>
    path.progress.completedNodes.includes(p.source)
  )
  return allDone ? 'available' : 'locked'
}

export function LearningPathGraph({ path, onToggleNode, interactive = true, className }: Props) {
  const sortedNodes = useMemo(() => topologicalSort(path), [path])

  return (
    <div className={cn('space-y-1', className)}>
      {sortedNodes.map((node, index) => {
        const state = getNodeState(node, path, sortedNodes)
        const style = TYPE_STYLES[node.type] || TYPE_STYLES.concept
        const isCurrentNode = path.progress.currentNode === node.id

        return (
          <div key={node.id} className="relative">
            {/* Connector line from previous node */}
            {index > 0 && (
              <div className="absolute left-[19px] -top-3 bottom-1/2 w-px bg-border" />
            )}

            <div className="flex items-start gap-3 relative">
              {/* Node circle */}
              <button
                onClick={() => {
                  if (interactive && state !== 'locked') onToggleNode(node.id)
                }}
                disabled={!interactive || state === 'locked'}
                className={cn(
                  'relative z-10 shrink-0 w-[38px] h-[38px] rounded-full flex items-center justify-center border-2 transition-all',
                  state === 'completed' && 'bg-primary border-primary text-primary-foreground',
                  state === 'available' && 'bg-background border-primary hover:bg-primary/10',
                  state === 'locked' && 'bg-muted border-border text-muted-foreground cursor-not-allowed',
                  isCurrentNode && state !== 'completed' && 'ring-2 ring-primary/30'
                )}
              >
                {state === 'completed' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : state === 'locked' ? (
                  <Lock className="w-4 h-4" />
                ) : isCurrentNode ? (
                  <Play className="w-4 h-4 ml-0.5" />
                ) : (
                  <span className="text-sm">{style.icon}</span>
                )}
              </button>

              {/* Node content */}
              <div className={cn(
                'flex-1 min-w-0 border rounded-lg p-3 transition-colors',
                style.bg, style.border,
                state === 'locked' && 'opacity-50',
                isCurrentNode && 'ring-1 ring-primary/30'
              )}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs text-muted-foreground">
                        {TYPE_LABELS[node.type]}
                      </span>
                      {isCurrentNode && state !== 'completed' && (
                        <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0 rounded-full">
                          当前
                        </span>
                      )}
                    </div>
                    <h4 className={cn(
                      'text-sm font-medium',
                      state === 'completed' && 'line-through text-muted-foreground'
                    )}>
                      {node.label}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                      {node.description}
                    </p>
                  </div>
                  <span className="text-[10px] text-muted-foreground flex items-center gap-1 shrink-0">
                    <Clock className="w-3 h-3" />
                    {node.estimatedMinutes}分
                  </span>
                </div>

                {/* Linked content */}
                {node.contentIds.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {node.contentIds.slice(0, 2).map(cid => (
                      <a
                        key={cid}
                        href={`/zhizhiwu/${cid}`}
                        onClick={e => e.stopPropagation()}
                        target="_blank"
                        className="text-[10px] inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-background/80 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <ExternalLink className="w-2.5 h-2.5" />
                        相关资源
                      </a>
                    ))}
                    {node.contentIds.length > 2 && (
                      <span className="text-[10px] text-muted-foreground">
                        +{node.contentIds.length - 2}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
