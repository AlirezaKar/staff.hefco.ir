import { api, getAll } from '../../../lib/api'
import type { Meeting } from '../../../lib/types'

export const fetchMeetings = () => getAll<Meeting>('/meetings/')
export const createMeeting = (payload: Record<string, unknown>) => api.post<Meeting>('/meetings/', payload)
export const updateMeeting = (id: number, payload: Record<string, unknown>) => api.patch<Meeting>(`/meetings/${id}/`, payload)
export const deleteMeeting = (id: number) => api.del<void>(`/meetings/${id}/`)
export const joinMeeting = (id: number) =>
  api.get<{ room: string; url: string; token: string; title: string }>(`/meetings/${id}/join/`)
