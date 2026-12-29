import { Link } from 'react-router-dom'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
interface AuthorLineProps {
  author: { id: string; username: string; avatar: string }
  date?: string
}

export function AuthorLine({ author, date }: AuthorLineProps) {
  return (
    <Link to={`/users/${author.id}`} className="flex items-center gap-2 hover:opacity-80 transition-opacity" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
      <Avatar className="h-5 w-5">
        <AvatarImage src={author.avatar} />
        <AvatarFallback className="text-xs bg-secondary text-secondary-foreground">
          {author.username.slice(0, 1)}
        </AvatarFallback>
      </Avatar>
      <span className="hover:underline">{author.username}</span>
      {date && (
        <>
          <span className="text-border">·</span>
          <span>{new Date(date).toLocaleDateString('zh-CN')}</span>
        </>
      )}
    </Link>
  )
}
