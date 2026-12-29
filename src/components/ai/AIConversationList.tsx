// AIConversationList — sidebar showing conversation history
import { useEffect } from 'react'
import { MessageSquare, Trash2, Plus } from 'lucide-react'
import { useAiStore } from '@/store/aiStore'
import { cn } from '@/lib/utils'

export function AIConversationList() {
  const {
    conversations,
    conversationsLoading,
    activeConversationId,
    setConversations,
    setConversationsLoading,
    setActiveConversationId,
    setMessages,
    setMessagesLoading,
    resetChat,
  } = useAiStore()

  // Fetch conversations on mount
  useEffect(() => {
    setConversationsLoading(true)
    fetch('/api/ai/conversations')
      .then(r => r.json())
      .then(data => {
        setConversations(Array.isArray(data) ? data : [])
        setConversationsLoading(false)
      })
      .catch(() => setConversationsLoading(false))
  }, [])

  const handleSelect = (id: string) => {
    setActiveConversationId(id)
    setMessagesLoading(true)
    fetch(`/api/ai/conversations/${id}`)
      .then(r => r.json())
      .then(data => {
        setMessages(Array.isArray(data) ? data : [])
        setMessagesLoading(false)
      })
      .catch(() => setMessagesLoading(false))
  }

  const handleNew = () => {
    resetChat()
  }

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/ai/conversations/${id}`, { method: 'DELETE' })
      setConversations(conversations.filter(c => c.id !== id))
      if (activeConversationId === id) {
        resetChat()
      }
    } catch (err) {
      console.error('Delete conversation error:', err)
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
        <h3 className="text-sm font-heading font-medium">对话历史</h3>
        <button
          onClick={handleNew}
          className="p-1.5 rounded-md hover:bg-muted transition-colors"
          title="新建对话"
        >
          <Plus className="w-4 h-4 text-muted-foreground/65" />
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto py-1">
        {conversationsLoading ? (
          <div className="space-y-1 px-2">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-9 bg-muted rounded-md animate-pulse mx-2 my-1" />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <p className="text-xs text-muted-foreground/55 text-center py-8">
            暂无对话记录
          </p>
        ) : (
          conversations.map(conv => (
            <div
              key={conv.id}
              onClick={() => handleSelect(conv.id)}
              className={cn(
                'group flex items-center gap-2 px-3 py-2 mx-1 rounded-md cursor-pointer transition-colors',
                activeConversationId === conv.id
                  ? 'bg-primary/10 text-primary'
                  : 'hover:bg-muted/50 text-foreground/80'
              )}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-50" />
              <span className="flex-1 text-xs truncate">{conv.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleDelete(conv.id)
                }}
                className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-muted transition-all"
                title="删除对话"
              >
                <Trash2 className="w-3 h-3 text-muted-foreground/55" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
