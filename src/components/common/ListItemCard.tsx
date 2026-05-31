import { Card } from '@/components/ui/card'

interface ListItemCardProps {
  children: React.ReactNode
  onClick: () => void
  delay?: number
}

export function ListItemCard({ children, onClick, delay = 0 }: ListItemCardProps) {
  return (
    <Card
      className="card-hover cursor-pointer border-0 shadow-sm animate-fade-in-up group"
      style={{ animationDelay: `${delay}ms` }}
      onClick={onClick}
    >
      {children}
    </Card>
  )
}
