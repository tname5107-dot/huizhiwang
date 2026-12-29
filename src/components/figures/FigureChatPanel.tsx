import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useFigureStore } from '@/store/figureStore'
import { cn } from '@/lib/utils'
import { Send, Loader2, Info } from 'lucide-react'
import type { Figure } from '@/types'

interface FigureChatPanelProps {
  figure: Figure
  className?: string
}

export function FigureChatPanel({ figure, className }: FigureChatPanelProps) {
  const { chats, setActiveFigure, setConversationId, addMessage, setIsStreaming, isStreaming, setMessages, resetChat } = useFigureStore()
  const chat = chats[figure.id] || { conversationId: null, messages: [] }
  const messages = chat.messages
  const [input, setInput] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Ensure active figure is set on mount (creates chat slot if needed)
  useEffect(() => {
    setActiveFigure(figure.id)
  }, [figure.id])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    const text = input.trim()
    if (!text || isStreaming) return

    setInput('')
    setIsStreaming(true)

    const userMsg = {
      id: `${Date.now()}-user`,
      role: 'user' as const,
      content: text,
      confidence: null,
      createdAt: new Date().toISOString(),
    }
    addMessage(userMsg)

    try {
      const res = await fetch(`/api/figures/${figure.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: chat.conversationId, message: text }),
      })
      const data = await res.json()

      if (res.ok) {
        if (!chat.conversationId) setConversationId(data.conversationId)
        addMessage({
          id: `${Date.now()}-assistant`,
          role: 'assistant',
          content: data.answer,
          citations: data.citations,
          confidence: data.confidence,
          createdAt: new Date().toISOString(),
        })
      } else {
        addMessage({
          id: `${Date.now()}-error`,
          role: 'assistant',
          content: data.error || '对话失败，请稍后重试',
          confidence: null,
          createdAt: new Date().toISOString(),
        })
      }
    } catch {
      addMessage({
        id: `${Date.now()}-error`,
        role: 'assistant',
        content: '网络错误，请稍后重试',
        confidence: null,
        createdAt: new Date().toISOString(),
      })
    } finally {
      setIsStreaming(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className={cn('flex flex-col h-full border border-border rounded-xl bg-card shadow-sm overflow-hidden', className)}>
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-muted/30">
        <Avatar className="h-8 w-8 ring-2 ring-primary/20">
          <AvatarImage src={figure.avatar} />
          <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
            {figure.name[0]}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">
            {figure.name}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-[300px] max-h-[500px]">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-2 py-10">
            <Info className="w-8 h-8 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">
              向{figure.name}提问，开始对话
            </p>
            <p className="text-xs text-muted-foreground/50">
              此对话基于该人物的已知著作和资料
            </p>
          </div>
        )}

        {messages.map(msg => (
          <div
            key={msg.id}
            className={cn(
              'flex',
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            )}
          >
            <div
              className={cn(
                'max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed',
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-br-sm shadow-sm'
                  : 'bg-secondary text-foreground rounded-bl-sm'
              )}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.citations && msg.citations.length > 0 && (
                <div className="mt-2 pt-2 border-t border-border/50">
                  <p className="text-[0.65rem] text-muted-foreground mb-1">引用来源：</p>
                  {msg.citations.map((c, i) => (
                    <p key={i} className="text-[0.65rem] text-muted-foreground/60">
                      · {c.sourceTitle}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {isStreaming && (
          <div className="flex justify-start">
            <div className="bg-secondary rounded-xl rounded-bl-sm px-3.5 py-2.5">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="flex items-end gap-2 px-4 py-3 border-t border-border bg-muted/20">
        <textarea
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`问${figure.name}一个问题...`}
          rows={1}
          className="flex-1 resize-none bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
        />
        <Button
          variant="vermilion"
          size="icon"
          className="h-9 w-9 shrink-0 rounded-md"
          onClick={handleSend}
          disabled={isStreaming || !input.trim()}
        >
          {isStreaming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
        </Button>
      </div>
    </div>
  )
}
