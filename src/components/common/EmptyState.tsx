import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={`text-center ${className || 'py-24'}`}>
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-secondary/60 mb-5">
        <Icon className="w-7 h-7 text-muted-foreground/55" />
      </div>
      <p className="text-base font-medium text-foreground/80 mb-1.5">{title}</p>
      {description && <p className="text-sm text-muted-foreground max-w-xs mx-auto">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
