import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { I18nProvider } from '../lib/i18n'
import LoginPage from './LoginPage'
import ForgotPasswordPage from './ForgotPasswordPage'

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

beforeEach(() => localStorage.clear())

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

  it('offers HR and email-code recovery choices, and HR returns to the choices', () => {
    renderAuthPage(<ForgotPasswordPage />)
    const hr = screen.getByRole('button', { name: /Ask HR to reset your password/ })
    const email = screen.getByRole('button', { name: /Reset using your profile email/ })
    expect(hr).toBeTruthy()
    expect(email).toBeTruthy()

    fireEvent.click(hr)
    expect(screen.getByText(/Contact your HR team or workspace administrator/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    const emailAgain = screen.getByRole('button', { name: /Reset using your profile email/ })
    expect(emailAgain).toBeTruthy()

    fireEvent.click(emailAgain)
    expect(screen.getByRole('button', { name: 'Send verification code' })).toBeTruthy()
  })
})
