export interface User {
  id: string
  username: string
  avatar: string
  bio: string
  selfIntro?: string
  goodAt?: string[]
  role: 'user' | 'admin'
  email?: string
  emailVerified?: boolean
  phone?: string
  countryCode?: string
  needPassword?: boolean
  followerCount?: number
  followingCount?: number
  isFollowedByMe?: boolean
}

export interface FollowUser {
  id: string
  username: string
  avatar: string
  bio: string
  isFollowedByMe?: boolean
  followedAt?: string
}

export interface BlockedUser {
  id: string
  username: string
  avatar: string
  bio: string
  blockedAt: string
}

export interface MutedUser {
  id: string
  username: string
  avatar: string
  bio: string
  mutedAt: string
}

export interface LoginHistoryEntry {
  ip: string
  userAgent: string
  createdAt: string
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected'

export interface FriendRequest {
  id: string
  fromId: string
  toId: string
  status: FriendRequestStatus
  createdAt: string
}

export interface Notification {
  id: string
  type: 'friend_request' | 'friend_accepted' | 'new_comment' | 'new_answer' | 'new_follower'
  fromUser: User
  message: string
  read: boolean
  createdAt: string
  link?: string
}
