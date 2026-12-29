// AIColumnPage — AI column article list page at /ai-column
import { useState, useEffect } from 'react'
import { Newspaper } from 'lucide-react'
import { BrushRevealHeading, ScrollReveal, StaggerList, StaggerItem } from '@/animations'
import { SkeletonCard, EmptyState, ErrorRetry } from '@/components/common'
import { AIColumnCard } from '@/components/ai/AIColumnCard'
import type { KnowledgeItem } from '@/types'

export function AIColumnPage() {
  const [items, setItems] = useState<KnowledgeItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = () => {
    setLoading(true)
    setError(null)
    fetch('/api/knowledge?source=ai&limit=20')
      .then(r => {
        if (!r.ok) throw new Error('加载失败')
        return r.json()
      })
      .then(data => {
        setItems(data.items || data || [])
        setLoading(false)
      })
      .catch(err => {
        console.error('AI Column fetch error:', err)
        setError('加载专栏文章失败，请稍后重试')
        setLoading(false)
      })
  }

  useEffect(() => {
    fetchData()
  }, [])

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <BrushRevealHeading as="h1" className="text-2xl font-bold font-heading mb-6 flex items-center gap-2">
        <span className="tech-tag">AI</span>
        AI 知识专栏
      </BrushRevealHeading>

      <ScrollReveal>
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonCard count={6} variant="grid" />
          </div>
        ) : error ? (
          <ErrorRetry message={error} onRetry={fetchData} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Newspaper}
            title="暂无专栏文章"
            description="AI 生成的专栏文章将在这里展示，敬请期待。"
          />
        ) : (
          <StaggerList>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map(item => (
                <StaggerItem key={item.id}>
                  <AIColumnCard
                    id={item.id}
                    title={item.title}
                    summary={item.summary || ''}
                    author={item.author}
                    createdAt={item.createdAt}
                    viewsCount={item.viewsCount}
                    tags={item.tags}
                    onClick={() => window.open(`/zhizhiwu/${item.id}`, '_blank')}
                  />
                </StaggerItem>
              ))}
            </div>
          </StaggerList>
        )}
      </ScrollReveal>
    </div>
  )
}
