import { api, getAll } from '../../../lib/api'
import type { Task, TaskEvent } from '../../../lib/types'

export const fetchTasks = (params: Record<string, string | number | undefined> = {}) => {
  const qs = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&')
  return getAll<Task>(`/tasks/${qs ? `?${qs}` : ''}`)
}
export const fetchTask = (id: number) => api.get<Task>(`/tasks/${id}/`)
export const createTask = (payload: Record<string, unknown>) => api.post<Task>('/tasks/', payload)
export const updateTask = (id: number, payload: Record<string, unknown>) => api.patch<Task>(`/tasks/${id}/`, payload)
export const deleteTask = (id: number) => api.del<void>(`/tasks/${id}/`)
export const approveTask = (id: number) => api.post<Task>(`/tasks/${id}/approve/`)
export const rejectTask = (id: number, reason: string) => api.post<Task>(`/tasks/${id}/reject/`, { reason })
export const resubmitTask = (id: number) => api.post<Task>(`/tasks/${id}/resubmit/`)
export const fetchTaskEvents = (id: number) => api.get<TaskEvent[]>(`/tasks/${id}/events/`)
export const saveTaskReport = (id: number, content: string) => api.post(`/tasks/${id}/report/`, { content })
export const setTaskStatus = (id: number, status: string) => api.patch<Task>(`/tasks/${id}/`, { status })
export const fetchAnalytics = () => api.get<import('../../../lib/types').Analytics>('/reports/analytics/')
