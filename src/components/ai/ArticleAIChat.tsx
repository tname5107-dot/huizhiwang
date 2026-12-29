// ArticleAIChat — inline AI Q&A panel embedded within article detail pages
// Sends the article content as context for article-aware answers
import { useState, useRef, useEffect } from 'react'
import { Bot, Send, Loader2, ChevronDown, ChevronUp, MessageCircle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AIAnswerCard } from './AIAnswerCard'
import type { AiMessage } from '@/types'

interface ArticleAIChatProps {
  contentId: string
  articleTitle?: string
}

export function ArticleAIChat({ contentId, articleTitle }: ArticleAIChatProps) {
  const [expanded, setExpanded] = useState(false)
  const [messages, setMessages] = useState<AiMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  // Focus input when expanded
  useEffect(() => {
    if (expanded) {
      inputRef.current?.focus()
    }
  }, [expanded])

  const handleSend = async () => {
    const trimmed = input.trim()
    if (!trimmed || loading) return

    setLoading(true)
    setInput('')

    // Optimistic user message
    const userMsg: AiMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: trimmed,
      citations: [],
      confidence: null,
      feedback: null,
      createdAt: new Date().toISOString(),
    }
    setMessages(prev => [...prev, userMsg])

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId,
          message: trimmed,
          contextContentId: contentId,
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '请求失败' }))
        throw new Error(err.error)
      }

      const data = await res.json()

      if (!conversationId) {
        setConversationId(data.conversationId)
      }

      setMessages(prev => [...prev, {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        citations: data.citations || [],
        confidence: data.confidence,
        feedback: null,
        createdAt: new Date().toISOString(),
      }])
    } catch (err) {
      console.error('Article AI chat error:', err)
      setMessages(prev => [...prev, {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: '抱歉，回答失败，请稍后重试。',
        citations: [],
        confidence: 0,
        feedback: null,
        createdAt: new Date().toISOString(),
      }])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleFeedback = async (messageId: string, feedback: 'helpful' | 'not_helpful') => {
    try {
      await fetch('/api/ai/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId, feedback }),
      })
    } catch (err) {
      console.error('Feedback error:', err)
    }
  }

  return (
    <div className="border border-border/60 rounded-xl bg-card/80 backdrop-blur overflow-hidden">
      {/* Header / Toggle */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <MessageCircle className="w-4 h-4 text-primary" />
          </div>
          <div className="text-left">
            <h4 className="text-sm font-heading font-medium">问 AI</h4>
            <p className="text-xs text-muted-foreground/65">
              {articleTitle ? `基于「${articleTitle.slice(0, 20)}${articleTitle.length > 20 ? '…' : ''}」提问` : '基于当前文章内容提问'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {messages.length > 0 && !expanded && (
            <span className="text-xs text-muted-foreground bg-muted/50 px-2 py-0.5 rounded-full">
              {messages.length} 条消息
            </span>
          )}
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-muted-foreground/65" />
          ) : (
            <ChevronUp className="w-4 h-4 text-muted-foreground/65" />
          )}
        </div>
      </button>

      {/* Expanded chat area */}
      {expanded && (
        <div className="border-t border-border/40">
          {/* Messages */}
          <div
            ref={scrollRef}
            className="px-4 py-3 space-y-1 max-h-[400px] overflow-y-auto"
          >
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Bot className="w-8 h-8 text-muted-foreground/40 mb-2" />
                <p className="text-sm text-muted-foreground/65">
                  对这篇文章有疑问？直接问我吧
                </p>
                <div className="flex flex-wrap gap-1.5 mt-3 justify-center">
                  {['这篇文章的核心观点是什么？', '能帮我总结一下吗？', '有哪些关键概念？'].map(q => (
                    <button
                      key={q}
                      onClick={() => { setInput(q); inputRef.current?.focus() }}
                      className="text-xs px-2.5 py-1 rounded-full border border-border/50 text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map(msg => (
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex items-start gap-3 py-2 justify-end">
                    <div className="bg-primary/10 text-primary text-sm rounded-2xl rounded-br-md px-3.5 py-2 max-w-[85%]">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <AIAnswerCard
                    key={msg.id}
                    content={msg.content}
                    citations={msg.citations}
                    confidence={msg.confidence}
                    messageId={msg.id}
                    feedback={msg.feedback}
                    onFeedback={handleFeedback}
                  />
                )
              ))
            )}
            {loading && messages[messages.length - 1]?.role === 'user' && (
              <AIAnswerCard
                content=""
                citations={[]}
                confidence={null}
                isLoading
              />
            )}
          </div>

          {/* Input */}
          <div className="flex items-center gap-2 px-4 py-3 border-t border-border/40 bg-muted/20">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="基于文章内容提问..."
              disabled={loading}
              className="border-0 bg-transparent h-9 px-0 text-sm focus-visible:ring-0"
            />
            <Button
              size="icon"
              variant="ghost"
              onClick={handleSend}
              disabled={!input.trim() || loading}
              className="shrink-0 h-8 w-8"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
