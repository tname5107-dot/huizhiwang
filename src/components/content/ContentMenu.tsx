import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MoreHorizontal, Share2, Flag, Edit3, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { useAuthStore } from '@/store/authStore'

interface ContentMenuProps {
  contentId: string
  authorId: string
  contentType: 'knowledge' | 'community' | 'collaboration' | 'news'
  onEdit?: () => void
  onDeleted?: () => void
}

const TYPE_URL_PREFIX: Record<string, string> = {
  knowledge: '/zhizhiwu',
  community: '/community',
  collaboration: '/collaboration',
  news: '/news',
}

export function ContentMenu({ contentId, authorId, contentType, onEdit, onDeleted }: ContentMenuProps) {
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [reportOpen, setReportOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const isAuthor = user?.id === authorId
  const isAdmin = user?.role === 'admin'
  const canModify = isAuthor || isAdmin
  const detailPath = `/${TYPE_URL_PREFIX[contentType] || contentType}/${contentId}`

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation()
    const url = `${window.location.origin}${detailPath}`
    if (navigator.share) {
      await navigator.share({ title: document.title, url })
    } else {
      await navigator.clipboard.writeText(url)
    }
  }

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm('确定要删除这条内容吗？')) return
    setDeleting(true)
    const res = await fetch(`/api/contents/${contentId}`, { method: 'DELETE' })
    if (res.ok) {
      onDeleted?.()
    } else {
      const d = await res.json().catch(() => ({}))
      alert(d.error || '删除失败')
    }
    setDeleting(false)
  }

  return (
    <div className="flex items-center gap-1" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
      {/* Direct delete button for authors/admins — no more hunting through menus */}
      {canModify && (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
          aria-label="删除"
          disabled={deleting}
          onClick={handleDelete}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full hover:bg-secondary/60"
              aria-label="更多操作"
            >
              <MoreHorizontal className="w-4 h-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-36">
          <DropdownMenuItem onClick={handleShare} className="gap-2 cursor-pointer">
            <Share2 className="w-4 h-4" />
            分享
          </DropdownMenuItem>
          <DropdownMenuItem
            className="gap-2 cursor-pointer"
            onClick={(e: React.MouseEvent) => { e.stopPropagation(); setReportOpen(!reportOpen) }}
          >
            <Flag className="w-4 h-4" />
            举报
          </DropdownMenuItem>
          {canModify && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="gap-2 cursor-pointer"
                onClick={(e: React.MouseEvent) => { e.stopPropagation(); onEdit?.() || navigate(detailPath) }}
              >
                <Edit3 className="w-4 h-4" />
                编辑
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
