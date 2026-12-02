import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../lib/api'
import { useAuth } from '../features/auth/hooks/useAuth'
import { authenticateWithPasskey, startOAuthSignIn } from '../features/auth/api/authFlowApi'
import { useI18n } from '../lib/i18n'

type Provider = 'github' | 'google' | 'slack' | 'facebook' | 'gitlab' | 'passkey'
const PROVIDERS: Provider[] = ['github', 'google', 'slack', 'facebook', 'gitlab', 'passkey']
const PROVIDER_LABELS: Record<Provider, string> = { github: 'GitHub', google: 'Google', slack: 'Slack', facebook: 'Facebook', gitlab: 'GitLab', passkey: 'passkey' }
const OAUTH_ERROR_KEYS: Record<string, 'oauth_cancelled' | 'oauth_account_not_found' | 'oauth_email_unverified' | 'oauth_not_configured' | 'oauth_failed'> = {
  cancelled: 'oauth_cancelled',
  'account-not-found': 'oauth_account_not_found',
  'email-unverified': 'oauth_email_unverified',
  'not-configured': 'oauth_not_configured',
  failed: 'oauth_failed',
}

function ProviderMark({ provider }: { provider: Provider }) {
  const classes: Record<Provider, string> = {
    github: 'mark-github', google: 'mark-google', slack: 'mark-slack', facebook: 'mark-facebook', gitlab: 'mark-gitlab', passkey: 'mark-passkey',
  }
  const labels: Record<Provider, string> = { github: 'GH', google: 'G', slack: 'S', facebook: 'f', gitlab: 'GL', passkey: '⌑' }
  return <span className={`provider-mark ${classes[provider]}`} aria-hidden="true">{labels[provider]}</span>
}

export default function LoginPage() {
  const { user, login, completeLogin } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [providerBusy, setProviderBusy] = useState<Provider | null>(null)

  useEffect(() => {
    const oauthError = searchParams.get('oauth_error')
    const oauthSuccess = searchParams.get('oauth') === 'success'
    const wasReset = searchParams.get('reset') === 'success'
    if (oauthError && OAUTH_ERROR_KEYS[oauthError]) setError(t(OAUTH_ERROR_KEYS[oauthError]))
    if (oauthSuccess) setNotice(t('oauth_success'))
    if (wasReset) setNotice(t('password_reset_success'))
    if (oauthError || oauthSuccess || wasReset) setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams, t])

  if (user) return <Navigate to="/" replace />

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await login(username.trim(), password)
      navigate('/', { replace: true })
    } catch {
      setError(t('sign_in_failed'))
    } finally {
      setBusy(false)
    }
  }

  const signInWith = async (provider: Provider) => {
    setError('')
    setNotice('')
    setProviderBusy(provider)
    try {
      if (provider === 'passkey') {
        const result = await authenticateWithPasskey()
        completeLogin(result.access, result.user)
        navigate('/', { replace: true })
        return
      }
      const result = await startOAuthSignIn(provider)
      window.location.assign(result.authorize_url)
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 503 ? t('oauth_not_configured') : provider === 'passkey' ? t('passkey_signin_failed') : t('oauth_failed'))
    } finally {
      setProviderBusy(null)
    }
  }

  return (
    <div className="auth-wrap">
      <aside className="auth-art">
        <div className="brand" style={{ padding: 0 }}><i>◒</i> orbito</div>
        <div>
          <div className="eyebrow" style={{ color: 'var(--lime)' }}>{t('people_operations')}</div>
          <h1>{t('login_hero_title')}</h1>
          <p>{t('login_hero_sub')}</p>
        </div>
        <small style={{ color: '#7f9a90' }}>© 2026 Orbito HR</small>
      </aside>
      <section className="auth-form">
        <form className="auth-box" onSubmit={submit}>
          <h2>{t('login')}</h2>
          <p className="muted auth-login-sub">{t('login_sub')}</p>
          <div className="field auth-field-first">
            <label htmlFor="login-username">{t('username')}</label>
            <input id="login-username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required />
          </div>
          <div className="field">
            <label htmlFor="login-password">{t('password')}</label>
            <input id="login-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
          </div>
          {error && <div className="auth-login-error" role="alert">{error}</div>}
          {notice && <div className="auth-login-notice" role="status">{notice}</div>}
          <button className="btn auth-submit" disabled={busy}>{busy ? t('loading') : t('login')}</button>
          <div className="auth-divider"><span>{t('or_continue_with')}</span></div>
          <div className="auth-provider-grid" role="group" aria-label={t('other_signin_methods')}>
            {PROVIDERS.map((provider) => <button
              key={provider}
              type="button"
              className="auth-provider-btn"
              disabled={!!providerBusy || busy}
              aria-label={`${t('sign_in_with')} ${provider === 'passkey' ? t('passkey') : PROVIDER_LABELS[provider]}`}
              onClick={() => void signInWith(provider)}
            >
              <ProviderMark provider={provider} />
              <span>{provider === 'passkey' ? t('passkey') : PROVIDER_LABELS[provider]}</span>
              {providerBusy === provider && <span className="provider-busy" aria-hidden="true">…</span>}
            </button>)}
          </div>
          <div className="auth-secondary-links">
            <Link to="/forgot-password">{t('forgot_password')}</Link>
            <Link to="/signup">{t('sign_up')}</Link>
          </div>
        </form>
      </section>
    </div>
  )
}
