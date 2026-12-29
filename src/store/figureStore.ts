import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { FigureChatMessage } from '@/types'

interface FigureChat {
  conversationId: string | null
  messages: FigureChatMessage[]
}

interface FigureChatState {
  /** Per-figure chat histories: figureId → { conversationId, messages } */
  chats: Record<string, FigureChat>
  activeFigureId: string | null
  isStreaming: boolean

  setActiveFigure: (id: string | null) => void
  setConversationId: (id: string | null) => void
  setMessages: (msgs: FigureChatMessage[]) => void
  addMessage: (msg: FigureChatMessage) => void
  setIsStreaming: (v: boolean) => void
  resetChat: (figureId: string) => void
}

export const useFigureStore = create<FigureChatState>()(
  persist(
    (set, get) => ({
      chats: {},
      activeFigureId: null,
      isStreaming: false,

      setActiveFigure: (id) => {
        // Ensure chat slot exists for this figure
        if (id && !get().chats[id]) {
          set((s) => ({
            activeFigureId: id,
            chats: { ...s.chats, [id]: { conversationId: null, messages: [] } },
          }))
        } else {
          set({ activeFigureId: id })
        }
      },
      setConversationId: (id) => {
        const { activeFigureId, chats } = get()
        if (!activeFigureId) return
        set({
          chats: {
            ...chats,
            [activeFigureId]: { ...chats[activeFigureId], conversationId: id },
          },
        })
      },
      setMessages: (msgs) => {
        const { activeFigureId, chats } = get()
        if (!activeFigureId) return
        set({
          chats: {
            ...chats,
            [activeFigureId]: { ...chats[activeFigureId], messages: msgs },
          },
        })
      },
      addMessage: (msg) => {
        const { activeFigureId, chats } = get()
        if (!activeFigureId) return
        const current = chats[activeFigureId] || { conversationId: null, messages: [] }
        set({
          chats: {
            ...chats,
            [activeFigureId]: {
              ...current,
              messages: [...current.messages, msg],
            },
          },
        })
      },
      setIsStreaming: (v) => set({ isStreaming: v }),
      resetChat: (figureId) => {
        set((s) => ({
          chats: {
            ...s.chats,
            [figureId]: { conversationId: null, messages: [] },
          },
          isStreaming: false,
        }))
      },
    }),
    {
      name: 'hui-figure-chats',
      partialize: (state) => ({ chats: state.chats }),
    }
  )
)
