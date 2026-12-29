// AIChatPanel — main chat area with message list, context indicator, follow-up suggestions
import { useEffect, useRef } from 'react'
import { MessageCircle } from 'lucide-react'
import { AIAnswerCard } from './AIAnswerCard'
import { AIContextIndicator } from './AIContextIndicator'
import { AIChatInput, type ChatSendData } from './AIChatInput'
import { useAiStore } from '@/store/aiStore'
import { useAuthStore } from '@/store/authStore'
import type { AiModule, AiMessage, ChatResponse } from '@/types'
import { AI_MODULE_LABELS } from '@/types'

interface AIChatPanelProps {
  module?: AiModule | null
  compact?: boolean
  figureId?: string
}

export function AIChatPanel({ module, compact, figureId }: AIChatPanelProps) {
  const {
    activeConversationId,
    messages,
    messagesLoading,
    isStreaming,
    selectedModule,
    contextState,
    suggestedFollowUps,
    relatedMemories,
    setActiveConversationId,
    setMessages,
    setMessagesLoading,
    addMessage,
    setIsStreaming,
    setSelectedModule,
    setContextState,
    setSuggestedFollowUps,
    setRelatedMemories,
  } = useAiStore()

  const scrollRef = useRef<HTMLDivElement>(null)
  const effectiveModule = module ?? selectedModule

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = async (data: ChatSendData) => {
    const { message, imageBase64, imageMimeType } = data
    setIsStreaming(true)

    // If image is attached, analyze it first via Vision API
    let visionText = ''
    let displayContent = message
    if (imageBase64) {
      displayContent = message || '请分析这张图片'
      try {
        const visRes = await fetch('/api/ai/vision', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64, mimeType: imageMimeType, prompt: message || undefined }),
        })
        if (visRes.ok) {
          const visData = await visRes.json()
          visionText = visData.text
        }
      } catch (err) {
        console.error('Vision analysis failed:', err)
      }
    }

    // Optimistically add user message (with image indicator if applicable)
    const tempUserMsg: AiMessage = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: imageBase64 ? `🖼️ ${displayContent}` : displayContent,
      citations: [],
      confidence: null,
      feedback: null,
      createdAt: new Date().toISOString(),
    }
    addMessage(tempUserMsg)
    setSuggestedFollowUps([])

    try {
      const chatBody: Record<string, unknown> = {
        conversationId: activeConversationId,
        message: visionText
          ? `${message}\n\n[图片分析结果]\n${visionText}`
          : message,
        module: effectiveModule,
        figureId: figureId || undefined,
      }

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chatBody),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '请求失败' }))
        throw new Error(err.error)
      }

      const data: ChatResponse = await res.json()

      // Set conversation ID on first message
      if (!activeConversationId) {
        setActiveConversationId(data.conversationId)
      }

      // Update context state for follow-up resolution
      if (data.contextState) {
        setContextState(data.contextState)
      }

      // Update follow-up suggestions
      if (data.suggestedFollowUps?.length) {
        setSuggestedFollowUps(data.suggestedFollowUps)
      }

      // Update related memories
      if (data.relatedMemories?.length) {
        setRelatedMemories(data.relatedMemories)
      }

      // Add AI response
      addMessage({
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        citations: data.citations || [],
        confidence: data.confidence,
        feedback: null,
        createdAt: new Date().toISOString(),
      })
    } catch (err) {
      console.error('Chat error:', err)
      addMessage({
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: '抱歉，回答失败，请稍后重试。',
        citations: [],
        confidence: 0,
        feedback: null,
        createdAt: new Date().toISOString(),
      })
    } finally {
      setIsStreaming(false)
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

  const handleFollowUpClick = (followUp: string) => {
    handleSend({ message: followUp })
  }

  const handleModuleChange = (m: AiModule | null) => {
    setSelectedModule(m)
  }

  const welcomeContent = (
    <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
        <MessageCircle className="w-7 h-7 text-primary" />
      </div>
      <h3 className="text-lg font-heading font-medium mb-2">
        {effectiveModule ? `${AI_MODULE_LABELS[effectiveModule]}模块` : '汇知网 AI 助手'}
      </h3>
      <p className="text-sm text-muted-foreground/75 max-w-md">
        我是汇知网的AI学习助手，可以基于站内知识库回答你的问题。
        {!effectiveModule && '选择上方模块可限定知识范围。'}
      </p>
    </div>
  )

  return (
    <div className={`flex flex-col h-full ${compact ? 'max-h-[60vh]' : ''}`}>
      {/* Context indicator */}
      <AIContextIndicator />

      {/* Related memories hint */}
      {relatedMemories.length > 0 && (
        <div className="px-3 pt-1">
          <div className="text-[11px] text-muted-foreground/60 px-1">
            💡 {relatedMemories[0]}
          </div>
        </div>
      )}

      {/* Messages area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
        {messages.length === 0 ? (
          welcomeContent
        ) : (
          messages.map((msg) => (
            msg.role === 'user' ? (
              <div key={msg.id} className="flex items-start gap-3 py-3 justify-end">
                <div className="bg-primary/10 text-primary text-sm rounded-2xl rounded-br-md px-4 py-2 max-w-[80%]">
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
        {isStreaming && messages[messages.length - 1]?.role === 'user' && (
          <AIAnswerCard
            content=""
            citations={[]}
            confidence={null}
            isLoading
          />
        )}

        {/* Follow-up suggestion buttons */}
        {suggestedFollowUps.length > 0 && !isStreaming && (
          <div className="flex flex-wrap gap-1.5 pt-2 pb-1">
            {suggestedFollowUps.map((s, i) => (
              <button
                key={i}
                onClick={() => handleFollowUpClick(s)}
                className="text-xs px-2.5 py-1 rounded-full bg-primary/5 hover:bg-primary/10 text-primary/70 hover:text-primary border border-primary/10 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Input */}
      <AIChatInput
        onSend={handleSend}
        loading={isStreaming}
        module={effectiveModule}
        onModuleChange={handleModuleChange}
      />
    </div>
  )
}
