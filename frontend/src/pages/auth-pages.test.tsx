import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { I18nProvider } from '../lib/i18n'
import LoginPage from './LoginPage'
import ForgotPasswordPage from './ForgotPasswordPage'
import { requestHrPasswordReset, requestRecoveryCode, resendPasswordResetLink, verifyRecoveryCode, verifyRecoveryProfile } from '../features/auth/api/authFlowApi'

vi.mock('../features/auth/api/authFlowApi', () => ({
  requestHrPasswordReset: vi.fn().mockResolvedValue({ detail: 'If an active account matches, HR will be notified.' }),
  requestRecoveryCode: vi.fn().mockResolvedValue({ challenge_id: 'challenge-1', detail: 'Code sent.' }),
  resendPasswordResetLink: vi.fn().mockResolvedValue({ detail: 'Reset link sent.' }),
  verifyRecoveryCode: vi.fn().mockResolvedValue({ identity_token: 'verified-identity-token', teams: [] }),
  verifyRecoveryProfile: vi.fn().mockResolvedValue({ detail: 'Reset link sent.' }),
}))

vi.mock('../features/auth/hooks/useAuth', () => ({
  useAuth: () => ({
    user: null,
    login: vi.fn(),
    completeLogin: vi.fn(),
  }),
}))

function renderAuthPage(page: React.ReactNode) {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <I18nProvider>{page}</I18nProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(requestHrPasswordReset).mockReset().mockResolvedValue({ detail: 'If an active account matches, HR will be notified.' })
  vi.mocked(requestRecoveryCode).mockReset().mockResolvedValue({ challenge_id: 'challenge-1', detail: 'Code sent.' })
  vi.mocked(resendPasswordResetLink).mockReset().mockResolvedValue({ detail: 'Reset link sent.' })
  vi.mocked(verifyRecoveryCode).mockReset().mockResolvedValue({ identity_token: 'verified-identity-token', teams: [] })
  vi.mocked(verifyRecoveryProfile).mockReset().mockResolvedValue({ detail: 'Reset link sent.' })
})

describe('public authentication pages', () => {
  it('shows all six requested sign-in methods and the recovery/signup links', () => {
    renderAuthPage(<LoginPage />)

    for (const provider of ['GitHub', 'Google', 'Slack', 'Facebook', 'GitLab', 'Passkey']) {
      expect(screen.getByRole('button', { name: `Sign in with ${provider}` })).toBeTruthy()
    }
    expect(screen.getByRole('link', { name: 'Forgot password?' }).getAttribute('href')).toBe('/forgot-password')
    expect(screen.getByRole('link', { name: 'Sign up' }).getAttribute('href')).toBe('/signup')
    expect((screen.getByLabelText('Username') as HTMLInputElement).value).toBe('')
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
    expect(screen.queryByText(/Demo accounts/i)).toBeNull()
  })

  it('submits an HR password reset request without revealing whether the account exists', async () => {
    renderAuthPage(<ForgotPasswordPage />)
    const hr = screen.getByRole('button', { name: /Ask HR to reset your password/ })
    const email = screen.getByRole('button', { name: /Reset using your profile email/ })
    expect(hr).toBeTruthy()
    expect(email).toBeTruthy()

    fireEvent.click(hr)
    expect(screen.getByText(/Enter the work email or username for your account/)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Work email or username'), { target: { value: 'riley@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send request to HR' }))
    await screen.findByText('If an active account matches, HR has been notified. They can review the request and reset the password.')
    expect(requestHrPasswordReset).toHaveBeenCalledWith('riley@example.com')

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    const emailAgain = screen.getByRole('button', { name: /Reset using your profile email/ })
    expect(emailAgain).toBeTruthy()
    fireEvent.click(emailAgain)
    expect(screen.getByRole('button', { name: 'Send verification code' })).toBeTruthy()
  })

  it('shows a 60-second countdown then allows the verification email to be resent', async () => {
    vi.useFakeTimers()
    try {
      renderAuthPage(<ForgotPasswordPage />)
      fireEvent.click(screen.getByRole('button', { name: /Reset using your profile email/ }))
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'person@example.com' } })
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Send verification code' }))
        await Promise.resolve()
      })

      expect(screen.getByRole('status').textContent).toBe('You can resend the email in 60 seconds.')
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
      expect(screen.getByRole('button', { name: 'Resend email' })).toBeTruthy()

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Resend email' }))
        await Promise.resolve()
      })
      expect(requestRecoveryCode).toHaveBeenCalledTimes(2)
      expect(screen.getByRole('status').textContent).toBe('You can resend the email in 60 seconds.')
    } finally {
      vi.useRealTimers()
    }
  })

  it('also allows the one-time reset-link email to be resent after the countdown', async () => {
    vi.useFakeTimers()
    try {
      renderAuthPage(<ForgotPasswordPage />)
      fireEvent.click(screen.getByRole('button', { name: /Reset using your profile email/ }))
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'person@example.com' } })
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Send verification code' }))
        await Promise.resolve()
      })
      for (let index = 0; index < 6; index += 1) {
        fireEvent.change(screen.getByLabelText(`Digit ${index + 1}`), { target: { value: String(index + 1) } })
      }
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Verify code' }))
        await Promise.resolve()
      })
      fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'member' } })
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Verify your identity' }))
        await Promise.resolve()
      })

      expect(screen.getByText(/A one-time password reset link has been sent to person@example.com/)).toBeTruthy()
      await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Resend email' }))
        await Promise.resolve()
      })
      expect(resendPasswordResetLink).toHaveBeenCalledWith('challenge-1', 'verified-identity-token')
      expect(screen.getByRole('status').textContent).toBe('You can resend the email in 60 seconds.')
    } finally {
      vi.useRealTimers()
    }
  })
})
