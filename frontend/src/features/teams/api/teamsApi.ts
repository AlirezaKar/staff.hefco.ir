import { api, getAll } from '../../../lib/api'
import type { CompanyInfo, Membership, Team, User } from '../../../lib/types'

export const fetchTeams = () => getAll<Team>('/teams/teams/')
export const createTeam = (payload: Record<string, unknown>) => api.post<Team>('/teams/teams/', payload)
export const updateTeam = (id: number, payload: Record<string, unknown>) => api.patch<Team>(`/teams/teams/${id}/`, payload)
export const deleteTeam = (id: number) => api.del<void>(`/teams/teams/${id}/`)
export const fetchMemberships = () => getAll<Membership>('/teams/memberships/')
export const addMembership = (payload: { user: number; team: number; role?: string }) =>
  api.post<Membership>('/teams/memberships/', payload)
export const updateMembership = (id: number, payload: Record<string, unknown>) =>
  api.patch<Membership>(`/teams/memberships/${id}/`, payload)
export const endMembership = (id: number) => api.patch<Membership>(`/teams/memberships/${id}/`, { is_active: false, left_at: new Date().toISOString() })
export const fetchPermissions = () => getAll<{ id: number; user: number; team: number | null; permission: string }>('/teams/permissions/')
export const grantPermission = (payload: { user: number; team: number | null; permission: string }) =>
  api.post('/teams/permissions/', payload)
export const fetchPeople = () => getAll<User>('/accounts/')
export const fetchCompanyInfo = () => api.get<CompanyInfo>('/accounts/company-info/1/')
