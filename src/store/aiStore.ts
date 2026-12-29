// AI Q&A Zustand store — conversation state, messages, streaming, module selection, context state
import { create } from 'zustand'
import type { AiConversation, AiMessage, AiModule, ContextState } from '@/types'

interface AiState {
  // Conversation list
  conversations: AiConversation[]
  conversationsLoading: boolean

  // Active conversation
  activeConversationId: string | null
  messages: AiMessage[]
  messagesLoading: boolean

  // Streaming state
  isStreaming: boolean

  // Module filter
  selectedModule: AiModule | null

  // New: Context state for follow-up questions
  contextState: ContextState | null

  // New: AI-suggested follow-up questions (rendered as quick buttons)
  suggestedFollowUps: string[]
  relatedMemories: string[]

  // Actions
  setConversations: (convs: AiConversation[]) => void
  setConversationsLoading: (loading: boolean) => void
  setActiveConversationId: (id: string | null) => void
  setMessages: (msgs: AiMessage[]) => void
  setMessagesLoading: (loading: boolean) => void
  addMessage: (msg: AiMessage) => void
  setIsStreaming: (v: boolean) => void
  setSelectedModule: (m: AiModule | null) => void
  setContextState: (s: ContextState | null) => void
  setSuggestedFollowUps: (ups: string[]) => void
  setRelatedMemories: (mems: string[]) => void

  // Helpers
  resetChat: () => void
}

export const useAiStore = create<AiState>((set) => ({
  conversations: [],
  conversationsLoading: false,
  activeConversationId: null,
  messages: [],
  messagesLoading: false,
  isStreaming: false,
  selectedModule: null,
  contextState: null,
  suggestedFollowUps: [],
  relatedMemories: [],

  setConversations: (conversations) => set({ conversations }),
  setConversationsLoading: (conversationsLoading) => set({ conversationsLoading }),
  setActiveConversationId: (activeConversationId) => set({ activeConversationId }),
  setMessages: (messages) => set({ messages }),
  setMessagesLoading: (messagesLoading) => set({ messagesLoading }),
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  setIsStreaming: (isStreaming) => set({ isStreaming }),
  setSelectedModule: (selectedModule) => set({ selectedModule }),
  setContextState: (contextState) => set({ contextState }),
  setSuggestedFollowUps: (suggestedFollowUps) => set({ suggestedFollowUps }),
  setRelatedMemories: (relatedMemories) => set({ relatedMemories }),
  resetChat: () => set({
    activeConversationId: null,
    messages: [],
    isStreaming: false,
    contextState: null,
    suggestedFollowUps: [],
    relatedMemories: [],
  }),
}))
