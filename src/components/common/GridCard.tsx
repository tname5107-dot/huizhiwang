import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface GridCardProps {
  children: React.ReactNode
  onClick: () => void
  cover?: string
  title: string
  description: string
  className?: string
}

export function GridCard({ children, onClick, cover, title, description, className }: GridCardProps) {
  return (
    <Card
      className={cn(
        "cursor-pointer overflow-hidden group",
        className
      )}
      onClick={onClick}
    >
      {cover && (
        <div className="aspect-video overflow-hidden bg-secondary/50">
          <img src={cover} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out" />
        </div>
      )}
      <CardHeader className="p-5 pb-3">
        {children}
        <CardTitle className="text-base leading-snug line-clamp-2 group-hover:text-primary transition-colors duration-300">
          {title}
        </CardTitle>
        <CardDescription className="line-clamp-2 text-sm leading-relaxed mt-1.5 indent-[2em]">
          {description}
        </CardDescription>
      </CardHeader>
    </Card>
  )
}

GridCard.Footer = function GridCardFooter({ children }: { children: React.ReactNode }) {
  return (
    <CardContent className="p-5 pt-0">
      <div className="flex items-center justify-between text-xs text-muted-foreground pt-3 border-t border-border/50">
        {children}
      </div>
    </CardContent>
  )
}
