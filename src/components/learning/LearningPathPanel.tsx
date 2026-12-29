// LearningPathPanel — 学习路径主面板
// 包含路径详情、进度图、操作按钮
import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LearningPathGraph } from './LearningPathGraph'
import { LearningPathGenerateForm } from './LearningPathGenerateForm'
import { LearningPathCard } from './LearningPathCard'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { SkeletonCard } from '@/components/common'
import { useLearningPathStore } from '@/store/learningPathStore'
import { cn } from '@/lib/utils'
import {
  ArrowLeft, Trash2, Archive, Sparkles, TrendingUp, BookOpen, Clock, Trophy,
} from 'lucide-react'

export function LearningPathPanel() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [showGenerate, setShowGenerate] = useState(false)

  const {
    paths, currentPath, loading, generating, error,
    fetchPaths, fetchPath, generatePath, toggleNodeComplete, archivePath, deletePath,
  } = useLearningPathStore()

  const selectedPathId = searchParams.get('path')

  useEffect(() => {
    fetchPaths()
  }, [])

  useEffect(() => {
    if (selectedPathId) {
      fetchPath(selectedPathId)
    }
  }, [selectedPathId])

  // If viewing a specific path
  if (selectedPathId && currentPath) {
    const totalMinutes = currentPath.nodes.reduce((s, n) => s + n.estimatedMinutes, 0)
    const progress = currentPath.nodes.length > 0
      ? Math.round((currentPath.progress.completedNodes.length / currentPath.nodes.length) * 100)
      : 0
    const completedCount = currentPath.progress.completedNodes.length

    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={() => {
              setSearchParams({})
            }}
          >
            <ArrowLeft className="w-4 h-4" />
            返回列表
          </Button>
          <div className="flex gap-1">
            {currentPath.status === 'active' && (
              <Button variant="ghost" size="sm" className="gap-1 text-xs"
                onClick={() => archivePath(currentPath.id)}>
                <Archive className="w-3.5 h-3.5" />
                归档
              </Button>
            )}
            <Button variant="ghost" size="sm" className="gap-1 text-xs text-destructive"
              onClick={() => {
                if (confirm('确定删除此学习路径？')) {
                  deletePath(currentPath.id)
                  setSearchParams({})
                }
              }}>
              <Trash2 className="w-3.5 h-3.5" />
              删除
            </Button>
          </div>
        </div>

        {/* Title & stats */}
        <div>
          <div className="flex items-center gap-2 mb-2">
            <BookOpen className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold font-heading">{currentPath.title}</h2>
          </div>
          {currentPath.description && (
            <p className="text-sm text-muted-foreground mb-3">{currentPath.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <Badge variant="secondary" className="text-[10px]">
              {currentPath.difficulty === 'beginner' ? '入门' : currentPath.difficulty === 'advanced' ? '进阶' : '中级'}
            </Badge>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              约 {totalMinutes >= 60 ? `${Math.round(totalMinutes / 60)}h` : `${totalMinutes}m`}
            </span>
            <span>{currentPath.nodes.length} 个学习节点</span>
            <span className="flex items-center gap-1">
              <Trophy className="w-3 h-3" />
              {completedCount}/{currentPath.nodes.length} 已完成
            </span>
          </div>

          {/* Progress bar */}
          <div className="mt-3 space-y-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>总进度</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Learning path graph */}
        <div className="border rounded-lg p-4 bg-card">
          <h3 className="text-sm font-medium mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            学习路线图
          </h3>
          <LearningPathGraph
            path={currentPath}
            onToggleNode={toggleNodeComplete}
          />
        </div>
      </div>
    )
  }

  // Path list view
  if (showGenerate) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            AI 生成学习路径
          </h3>
          <Button variant="ghost" size="sm" onClick={() => setShowGenerate(false)}>
            取消
          </Button>
        </div>
        <LearningPathGenerateForm
          onGenerate={async (topic, difficulty) => {
            const path = await generatePath(topic, difficulty)
            if (path) {
              setShowGenerate(false)
              setSearchParams({ path: path.id })
            }
          }}
          generating={generating}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-primary" />
          我的学习路径
        </h3>
        <Button size="sm" className="gap-1.5" onClick={() => setShowGenerate(true)}>
          <Sparkles className="w-3.5 h-3.5" />
          新建路径
        </Button>
      </div>

      {/* Error */}
      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}

      {/* Loading */}
      {loading && <SkeletonCard count={3} variant="list" />}

      {/* Empty state */}
      {!loading && paths.length === 0 && (
        <div className="text-center py-8 border rounded-lg bg-secondary/20">
          <BookOpen className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground mb-1">还没有学习路径</p>
          <p className="text-xs text-muted-foreground/70 mb-3">
            让 AI 为你规划个性化的学习路线
          </p>
          <Button size="sm" className="gap-1.5" onClick={() => setShowGenerate(true)}>
            <Sparkles className="w-3.5 h-3.5" />
            创建第一条学习路径
          </Button>
        </div>
      )}

      {/* Path list */}
      {!loading && paths.length > 0 && (
        <div className="space-y-2">
          {/* Active paths first */}
          {paths.filter(p => p.status === 'active').map(path => (
            <LearningPathCard
              key={path.id}
              path={path}
              onArchive={archivePath}
              onDelete={deletePath}
            />
          ))}
          {/* Completed paths */}
          {paths.filter(p => p.status === 'completed').map(path => (
            <LearningPathCard
              key={path.id}
              path={path}
              onArchive={archivePath}
              onDelete={deletePath}
            />
          ))}
        </div>
      )}
    </div>
  )
}
