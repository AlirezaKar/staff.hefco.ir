import { api, getAll } from '../../../lib/api'
import type { ChatMessage, ChatRoom } from '../../../lib/types'

export const fetchRooms = () => getAll<ChatRoom>('/chat/rooms/')
export const fetchMessages = (roomId: number) => getAll<ChatMessage>(`/chat/messages/?room=${roomId}`)
export const sendMessage = (room: number, body: string) => api.post<ChatMessage>('/chat/messages/', { room, body })
export const editMessage = (id: number, body: string) => api.patch<ChatMessage>(`/chat/messages/${id}/`, { body })
export const deleteMessage = (id: number) => api.del<void>(`/chat/messages/${id}/`)
export const searchMessages = (q: string, room?: number) =>
  api.get<ChatMessage[]>(`/chat/search/?q=${encodeURIComponent(q)}${room ? `&room=${room}` : ''}`)
export const createRoom = (payload: Record<string, unknown>) => api.post<ChatRoom>('/chat/rooms/', payload)
export const updateRoom = (id: number, payload: Record<string, unknown>) => api.patch<ChatRoom>(`/chat/rooms/${id}/`, payload)
export const archiveRoom = (id: number, isArchived = true) =>
  api.post<ChatRoom>(`/chat/rooms/${id}/archive/`, { is_archived: isArchived })
