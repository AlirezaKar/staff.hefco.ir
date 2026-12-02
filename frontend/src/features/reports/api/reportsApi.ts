import { api } from '../../../lib/api'
import type { Analytics, Task } from '../../../lib/types'
import { getAll } from '../../../lib/api'

export const fetchAnalytics = () => api.get<Analytics>('/reports/analytics/')
export const fetchCompletedTasks = () => getAll<Task>('/tasks/?status=completed')
export const fetchAllTasks = () => getAll<Task>('/tasks/')
