import { api, getAll } from '../../../lib/api'
import type { Notification, Preferences } from '../../../lib/types'

export const fetchNotifications = () => getAll<Notification>('/notifications/')
export const markRead = (id: number) => api.patch<Notification>(`/notifications/${id}/`, { is_read: true })
export const markAllRead = () => api.post('/notifications/mark_all_read/')
export const fetchPreferences = () => api.get<Preferences>('/notifications/preferences/mine/')
export const updatePreferences = (payload: Partial<Preferences>) =>
  api.put<Preferences>('/notifications/preferences/update_mine/', payload)
