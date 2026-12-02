import { api } from '../../../lib/api'

export interface PasswordResetAuditEntry {
  id: number
  action: 'password_reset_hr' | 'password_reset_self_service'
  actor_name: string
  target_name: string
  reset_number: number
  created_at: string
}

export interface PasswordResetRequester {
  id: number | null
  full_name: string
  username: string
  email: string
  phone: string
  position: string
  manager: string
  teams: string[]
  date_joined: string | null
}

export interface HRPasswordResetRequest {
  id: number
  status: 'pending' | 'completed'
  created_at: string
  resolved_at: string | null
  resolved_by: { id: number; full_name: string } | null
  requester: PasswordResetRequester
  reset_count: number
  audit_history: PasswordResetAuditEntry[]
}

export const fetchHRPasswordResetRequest = (id: number) =>
  api.get<HRPasswordResetRequest>(`/accounts/password-reset-requests/${id}/`)

export const resetPasswordFromHRRequest = (id: number, payload: { new_password: string; confirm_password: string }) =>
  api.post<{ detail: string; reset_count: number }>(`/accounts/password-reset-requests/${id}/reset/`, payload)
