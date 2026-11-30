import { api } from '../../../lib/api'
import type { User } from '../../../lib/types'

export const fetchMe = () => api.get<User>('/auth/me/')
export const fetchOrgChart = () => api.get<User[]>('/accounts/org-chart/')
export const fetchUsers = () => api.get<User[] | { results: User[] }>('/accounts/')
export const updateUser = (id: number, payload: Partial<User> | FormData) => api.patch<User>(`/accounts/${id}/`, payload)
export const createUser = (payload: Record<string, unknown>) => api.post<User>('/accounts/', payload)
