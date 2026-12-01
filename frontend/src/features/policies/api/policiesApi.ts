import { api, getAll } from '../../../lib/api'

export interface CompanyPolicy {
  id: number; title: string; category: string; summary: string; content: string; version: number
  is_published: boolean; created_by_name: string; updated_by_name: string; created_at: string; updated_at: string
}
export const fetchPolicies = () => getAll<CompanyPolicy>('/policies/')
export const createPolicy = (payload: Partial<CompanyPolicy>) => api.post<CompanyPolicy>('/policies/', payload)
export const updatePolicy = (id: number, payload: Partial<CompanyPolicy>) => api.patch<CompanyPolicy>(`/policies/${id}/`, payload)
export const deletePolicy = (id: number) => api.del<void>(`/policies/${id}/`)
