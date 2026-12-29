// AIColumnCard — card for AI-generated column articles
import { Card, CardContent } from '@/components/ui/card'
import { AuthorLine } from '@/components/common'
import type { User } from '@/types'

interface AIColumnCardProps {
  id: string
  title: string
  summary: string
  author: User
  createdAt: string
  viewsCount: number
  tags?: string[]
  onClick?: () => void
}

export function AIColumnCard({ id, title, summary, author, createdAt, viewsCount, tags, onClick }: AIColumnCardProps) {
  return (
    <Card className="tech-card cursor-pointer hover:shadow-md transition-all group" onClick={onClick}>
      <CardContent className="p-4">
        {/* AI badge */}
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[11px] px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
            AI 生成
          </span>
          {tags?.slice(0, 3).map(tag => (
            <span key={tag} className="text-[11px] text-muted-foreground/55">{tag}</span>
          ))}
        </div>

        <h3 className="text-base font-heading font-medium mb-1.5 line-clamp-2 group-hover:text-primary transition-colors">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground/75 line-clamp-2 mb-3">
          {summary}
        </p>

        <AuthorLine
          author={author}
          date={createdAt}
          extra={
            <span className="text-xs text-muted-foreground/55">{viewsCount} 次阅读</span>
          }
        />
      </CardContent>
    </Card>
  )
}
