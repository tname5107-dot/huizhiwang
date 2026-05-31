import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import type { User } from '@/types'

interface AuthorLineProps {
  author: User
  date?: string
}

export function AuthorLine({ author, date }: AuthorLineProps) {
  return (
    <div className="flex items-center gap-2">
      <Avatar className="h-5 w-5">
        <AvatarFallback className="text-[10px] bg-secondary text-secondary-foreground">
          {author.username.slice(0, 1)}
        </AvatarFallback>
      </Avatar>
      <span>{author.username}</span>
      {date && (
        <>
          <span className="text-border">·</span>
          <span>{new Date(date).toLocaleDateString('zh-CN')}</span>
        </>
      )}
    </div>
  )
}
