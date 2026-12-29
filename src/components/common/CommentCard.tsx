import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ThumbsUp, ThumbsDown, MessageSquareReply, ChevronDown, ChevronUp } from 'lucide-react'
import type { Comment } from '@/types'

interface CommentCardProps {
  comment: Comment
  currentUser: { id: string; username: string; avatar?: string } | null
  onReply: (parentId: string, body: string) => Promise<void>
  onVote: (commentId: string, vote: 'up' | 'down') => Promise<void>
  isReply?: boolean
}

export function CommentCard({ comment, currentUser, onReply, onVote, isReply }: CommentCardProps) {
  const [showReplyInput, setShowReplyInput] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [replySubmitting, setReplySubmitting] = useState(false)
  const [voteLoading, setVoteLoading] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  const netScore = (comment.upvotes || 0) - (comment.downvotes || 0)
  const isDownvoted = netScore <= -5

  const handleVote = async (vote: 'up' | 'down') => {
    if (voteLoading || !currentUser) return
    setVoteLoading(true)
    try {
      await onVote(comment.id, vote)
    } finally {
      setVoteLoading(false)
    }
  }

  const handleSubmitReply = async () => {
    if (!replyText.trim() || replySubmitting) return
    setReplySubmitting(true)
    try {
      await onReply(comment.id, replyText.trim())
      setReplyText('')
      setShowReplyInput(false)
    } finally {
      setReplySubmitting(false)
    }
  }

  const handleReplyClick = () => {
    if (!currentUser) return
    setReplyText(`@${comment.author.username} `)
    setShowReplyInput(true)
  }

  return (
    <div className={`flex gap-3 ${isReply ? 'mt-3' : 'animate-fade-in-up'}`}>
      <Link to={`/users/${comment.author.id}`} className="shrink-0" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
        <Avatar className="h-8 w-8">
          <AvatarImage src={comment.author.avatar} />
          <AvatarFallback className="text-xs bg-secondary text-secondary-foreground">
            {comment.author.username.slice(0, 2)}
          </AvatarFallback>
        </Avatar>
      </Link>
      <div className="flex-1 min-w-0">
        {/* Author + time */}
        <div className="flex items-center gap-2 mb-1">
          <Link to={`/users/${comment.author.id}`} className="text-sm font-medium hover:underline" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
            {comment.author.username}
          </Link>
          <span className="text-xs text-muted-foreground/75">
            {new Date(comment.createdAt).toLocaleDateString('zh-CN')}
          </span>
        </div>

        {/* Body / collapsed state */}
        {collapsed ? (
          <button
            onClick={() => setCollapsed(false)}
            className="text-sm text-muted-foreground/65 hover:text-muted-foreground cursor-pointer"
          >
            [该评论已被折叠] 点击展开
          </button>
        ) : (
          <>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{comment.content}</p>

            {/* Vote + Reply row */}
            <div className="flex items-center gap-3 mt-2">
              {/* Upvote */}
              <button
                onClick={() => handleVote('up')}
                disabled={!currentUser}
                className={`inline-flex items-center gap-0.5 text-xs transition-colors cursor-pointer disabled:cursor-default
                  ${comment.userVote === 'up' ? 'text-primary font-semibold' : 'text-muted-foreground/65 hover:text-primary'}`}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
              </button>

              {/* Score */}
              <span className={`text-xs font-medium min-w-[1.5rem] text-center ${netScore > 0 ? 'text-primary' : netScore < 0 ? 'text-destructive' : 'text-muted-foreground/65'}`}>
                {netScore}
              </span>

              {/* Downvote */}
              <button
                onClick={() => handleVote('down')}
                disabled={!currentUser}
                className={`inline-flex items-center gap-0.5 text-xs transition-colors cursor-pointer disabled:cursor-default
                  ${comment.userVote === 'down' ? 'text-destructive font-semibold' : 'text-muted-foreground/65 hover:text-destructive'}`}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
              </button>

              {/* Reply button — only on top-level comments for 2-level nesting */}
              {!comment.parentId && currentUser && (
                <button
                  onClick={handleReplyClick}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground/65 hover:text-primary transition-colors cursor-pointer ml-2"
                >
                  <MessageSquareReply className="w-3.5 h-3.5" />
                  回复
                </button>
              )}
            </div>

            {/* Inline reply input */}
            {showReplyInput && (
              <div className="mt-3 space-y-2">
                <Textarea
                  value={replyText}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReplyText(e.target.value)}
                  rows={2}
                  placeholder={`回复 @${comment.author.username}...`}
                  className="bg-secondary/20 border-0 resize-none text-sm"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => { setShowReplyInput(false); setReplyText('') }}
                    className="text-xs"
                  >
                    取消
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSubmitReply}
                    disabled={!replyText.trim() || replySubmitting}
                    className="gap-1 text-xs"
                  >
                    {replySubmitting ? '发送中...' : '回复'}
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Nested replies */}
        {comment.replies.length > 0 && (
          <div className="mt-3 ml-4 pl-4 border-l-2 border-primary/10 space-y-0">
            {comment.replies.map(reply => (
              <CommentCard
                key={reply.id}
                comment={reply}
                currentUser={currentUser}
                onReply={onReply}
                onVote={onVote}
                isReply
              />
            ))}
            {/* Collapse toggle for deeply-downvoted comments */}
            {isDownvoted && !collapsed && (
              <button
                onClick={() => setCollapsed(true)}
                className="text-xs text-muted-foreground/55 hover:text-muted-foreground cursor-pointer mt-1"
              >
                <ChevronUp className="w-3 h-3 inline mr-0.5" />
                折叠评论
              </button>
            )}
            {isDownvoted && collapsed && comment.replies.length > 0 && (
              <span className="text-xs text-muted-foreground/55">
                {comment.replies.length} 条回复已折叠
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
