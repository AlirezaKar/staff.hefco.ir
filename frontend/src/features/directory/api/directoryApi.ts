import { api, getAll } from '../../../lib/api'
import type { User } from '../../../lib/types'

export const fetchDirectory = () => getAll<User>('/accounts/')
export const fetchOrgChart = () => api.get<User[]>('/accounts/org-chart/')
export const globalSearch = (q: string) =>
  api.get<{ tasks: import('../../../lib/types').Task[]; people: User[]; teams: import('../../../lib/types').Team[] }>(
    `/search/?q=${encodeURIComponent(q)}`,
  )
