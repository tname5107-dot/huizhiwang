import type { User } from './user'

export interface Message {
  id: string
  fromId: string
  toId: string
  content: string
  type: 'text' | 'image'
  createdAt: string
}

export interface Conversation {
  userId: string
  user: User
  lastMessage: Message
  unreadCount: number
}
