import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuthStore } from '@/store/authStore'
import { ErrorRetry } from '@/components/common'
import type { Message, User } from '@/types'
import { ArrowLeft, Send, UserPlus, MoreHorizontal } from 'lucide-react'

export function ChatPage() {
  const { userId } = useParams()
  const { user } = useAuthStore()
  const navigate = useNavigate()
  const [messages, setMessages] = useState<Message[]>([])
  const [chatUser, setChatUser] = useState<User | null>(null)
  const [newMsg, setNewMsg] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!user) { navigate('/login'); return }
    setLoading(true)
    setError(null)
    Promise.all([
      fetch(`/api/messages?with=${userId}`).then(r => r.json()),
      fetch(`/api/users/${userId}`).then(r => r.json()),
    ]).then(([msgs, uData]) => {
      setMessages(msgs)
      setChatUser(uData.user || uData)
    }).catch(err => {
      console.error('Failed to load chat:', err)
      setError('加载失败，请稍后重试')
    }).finally(() => {
      setLoading(false)
    })
  }, [userId, user, navigate, retryKey])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async () => {
    if (!newMsg.trim()) return
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toId: userId!, content: newMsg, type: 'text' }),
    })
    const msg = await res.json()
    setMessages(prev => [...prev, msg])
    setNewMsg('')
  }

  if (!user) return null

  if (error && !chatUser) {
    return (
      <div className="max-w-2xl mx-auto">
        <ErrorRetry message={error} onRetry={() => setRetryKey(k => k + 1)} />
      </div>
    )
  }

  if (!chatUser) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="animate-spin h-8 w-8 border-[3px] border-primary border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto h-[calc(100vh-8rem)] flex flex-col">
      {/* Chat Header */}
      <div className="flex items-center gap-3 pb-4 border-b mb-4">
        <button onClick={() => navigate('/messages')} className="text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <Avatar className="h-9 w-9 ring-2 ring-primary/10">
          <AvatarImage src={chatUser.avatar} />
          <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">{chatUser.username.slice(0, 2)}</AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <p className="text-sm font-medium">{chatUser.username}</p>
          <p className="text-xs text-muted-foreground">{chatUser.bio}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <UserPlus className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <MoreHorizontal className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto space-y-3 px-1">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            发送第一条消息，开始对话吧
          </div>
        ) : (
          messages.map(msg => {
            const isMe = msg.fromId === user.id
            return (
              <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                {!isMe && (
                  <Avatar className="h-7 w-7 shrink-0 mr-2 mt-0.5">
                    <AvatarImage src={chatUser.avatar} />
                    <AvatarFallback className="text-xs bg-secondary text-secondary-foreground">{chatUser.username.slice(0, 2)}</AvatarFallback>
                  </Avatar>
                )}
                <div className={`max-w-[70%] px-3.5 py-2 rounded-2xl text-sm leading-relaxed ${
                  isMe
                    ? 'bg-primary text-primary-foreground rounded-br-md'
                    : 'bg-secondary text-foreground rounded-bl-md'
                }`}>
                  {msg.content}
                </div>
                {isMe && (
                  <Avatar className="h-7 w-7 shrink-0 ml-2 mt-0.5">
                    <AvatarImage src={user.avatar} />
                    <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">{user.username.slice(0, 2)}</AvatarFallback>
                  </Avatar>
                )}
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="flex items-center gap-2 pt-4 border-t mt-4">
        <Input
          placeholder="输入消息..."
          value={newMsg}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewMsg(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && sendMessage()}
          className="flex-1 bg-card/95 backdrop-blur-sm border border-border/50 rounded-full px-4"
        />
        <Button size="icon" onClick={sendMessage} disabled={!newMsg.trim()} className="rounded-full shrink-0">
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  )
}
