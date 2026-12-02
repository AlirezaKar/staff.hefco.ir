import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { I18nProvider } from '../lib/i18n'
import {
  fetchHRPasswordResetRequest,
  resetPasswordFromHRRequest,
  type HRPasswordResetRequest,
} from '../features/accounts/api/passwordResetApi'
import HRPasswordResetRequestPage from './HRPasswordResetRequestPage'
import HRPasswordResetFormPage from './HRPasswordResetFormPage'

vi.mock('../features/accounts/api/passwordResetApi', () => ({
  fetchHRPasswordResetRequest: vi.fn(),
  resetPasswordFromHRRequest: vi.fn(),
}))

const pendingRequest: HRPasswordResetRequest = {
  id: 7,
  status: 'pending',
  created_at: '2026-11-30T12:00:00Z',
  resolved_at: null,
  resolved_by: null,
  requester: {
    id: 12,
    full_name: 'Riley Morgan',
    username: 'riley',
    email: 'riley@example.com',
    phone: '555-0100',
    position: 'member',
    manager: 'Harper',
    teams: ['Customer care'],
    date_joined: '2025-02-01T12:00:00Z',
  },
  reset_count: 1,
  audit_history: [{
    id: 3,
    action: 'password_reset_hr',
    actor_name: 'Harper',
    target_name: 'Riley Morgan',
    reset_number: 1,
    created_at: '2026-10-01T11:30:00Z',
  }],
}

function renderResetPage(path: string) {
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/hr/password-reset-requests/:requestId" element={<HRPasswordResetRequestPage />} />
          <Route path="/hr/password-reset-requests/:requestId/reset" element={<HRPasswordResetFormPage />} />
        </Routes>
      </MemoryRouter>
    </I18nProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(fetchHRPasswordResetRequest).mockReset().mockResolvedValue(pendingRequest)
  vi.mocked(resetPasswordFromHRRequest).mockReset().mockResolvedValue({ detail: 'ok', reset_count: 2 })
})

describe('HR password reset pages', () => {
  it('shows the requester profile, audit count, history, and reset action', async () => {
    renderResetPage('/hr/password-reset-requests/7')

    expect(await screen.findByRole('heading', { name: 'Password reset request' })).toBeTruthy()
    expect(screen.getByText('Riley Morgan')).toBeTruthy()
    expect(screen.getByText('riley@example.com')).toBeTruthy()
    expect(screen.getByText('Customer care')).toBeTruthy()
    expect(screen.getByText('Password changes: 1')).toBeTruthy()
    expect(screen.getByText(/Reset by HR/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Reset password' }).getAttribute('href')).toBe('/hr/password-reset-requests/7/reset')
  })

  it('submits a new password and returns to the request audit details', async () => {
    vi.mocked(fetchHRPasswordResetRequest)
      .mockResolvedValueOnce(pendingRequest)
      .mockResolvedValueOnce({ ...pendingRequest, status: 'completed', resolved_at: '2026-11-30T12:05:00Z' })
    renderResetPage('/hr/password-reset-requests/7/reset')

    await screen.findByText(/Changing password for/)
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'New-Strong-Cedar-2026!' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'New-Strong-Cedar-2026!' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }))

    await waitFor(() => expect(resetPasswordFromHRRequest).toHaveBeenCalledWith(7, {
      new_password: 'New-Strong-Cedar-2026!',
      confirm_password: 'New-Strong-Cedar-2026!',
    }))
    expect(await screen.findByText('Completed')).toBeTruthy()
  })
})
