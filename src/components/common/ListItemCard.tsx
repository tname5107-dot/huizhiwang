import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface ListItemCardProps {
  children: React.ReactNode
  onClick: () => void
  delay?: number
}

export function ListItemCard({ children, onClick, delay = 0 }: ListItemCardProps) {
  return (
    <Card
      className={cn(
        "cursor-pointer animate-fade-in-up group",
      )}
      style={{ animationDelay: `${delay}ms` }}
      onClick={onClick}
    >
      {children}
    </Card>
  )
}
