import { Card, CardHeader } from '@/components/ui/card'

interface SkeletonCardProps {
  count?: number
  variant?: 'list' | 'grid'
}

export function SkeletonCard({ count = 4, variant = 'list' }: SkeletonCardProps) {
  const items = Array.from({ length: count })

  if (variant === 'grid') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardHeader className="space-y-3 p-5">
              <div className="h-3 bg-muted rounded w-16" />
              <div className="h-5 bg-muted rounded w-3/4" />
              <div className="h-3 bg-muted rounded w-full" />
              <div className="h-3 bg-muted rounded w-2/3" />
            </CardHeader>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {items.map((_, i) => (
        <Card key={i} className="animate-pulse border-0 shadow-[0_1px_2px_var(--shadow-ink-sm),0_4px_16px_var(--shadow-ink)]">
          <CardHeader className="space-y-2 p-5">
            <div className="h-3 bg-muted rounded w-20" />
            <div className="h-5 bg-muted rounded w-3/4" />
            <div className="h-3 bg-muted rounded w-full" />
          </CardHeader>
        </Card>
      ))}
    </div>
  )
}
