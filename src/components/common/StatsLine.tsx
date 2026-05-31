import { Heart, MessageCircle, Eye, Bookmark } from 'lucide-react'

interface StatsLineProps {
  likes?: number
  comments?: number
  views?: number
  bookmarks?: number
}

export function StatsLine({ likes, comments, views, bookmarks }: StatsLineProps) {
  return (
    <div className="flex items-center gap-4">
      {likes !== undefined && (
        <span className="flex items-center gap-1"><Heart className="w-3 h-3" />{likes}</span>
      )}
      {comments !== undefined && (
        <span className="flex items-center gap-1"><MessageCircle className="w-3 h-3" />{comments}</span>
      )}
      {views !== undefined && (
        <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{views}</span>
      )}
      {bookmarks !== undefined && (
        <span className="flex items-center gap-1"><Bookmark className="w-3 h-3" />{bookmarks}</span>
      )}
    </div>
  )
}
