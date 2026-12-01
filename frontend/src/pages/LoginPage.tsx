import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useI18n } from '../lib/i18n'

const DEMOS = [
  { u: 'aria', name: 'Aria', role: 'role_ceo' },
  { u: 'samira', name: 'Samira', role: 'role_hr' },
  { u: 'lina', name: 'Lina', role: 'role_leader' },
  { u: 'diego', name: 'Diego', role: 'role_member' },
] as const

export default function LoginPage() {
  const { user, login } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [username, setUsername] = useState('aria')
  const [password, setPassword] = useState('demo1234')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(username, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : t('sign_in_failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-wrap">
      <aside className="auth-art">
        <div className="brand" style={{ padding: 0 }}>
          <i>◒</i> orbito
        </div>
        <div>
          <div className="eyebrow" style={{ color: 'var(--lime)' }}>
            {t('people_operations')}
          </div>
          <h1>{t('login_hero_title')}</h1>
          <p>{t('login_hero_sub')}</p>
        </div>
        <small style={{ color: '#7f9a90' }}>© 2026 Orbito HR</small>
      </aside>
      <section className="auth-form">
        <form className="auth-box" onSubmit={submit}>
          <h2>{t('login')}</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {t('login_sub')}
          </p>
          <div className="field" style={{ marginTop: 18 }}>
            <label>{t('username')}</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </div>
          <div className="field">
            <label>{t('password')}</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </div>
          {error && <div style={{ color: '#b5342b', fontSize: 11.5, marginBottom: 8 }}>{error}</div>}
          <button className="btn" style={{ width: '100%' }} disabled={busy}>
            {busy ? t('loading') : t('login')}
          </button>
          <div className="demo-list">
            {t('demos')} — {t('shared_password')} <b>demo1234</b>
            <div>
              {DEMOS.map((d) => (
                <button
                  key={d.u}
                  type="button"
                  onClick={() => {
                    setUsername(d.u)
                    setPassword('demo1234')
                  }}
                >
                  {d.name} · {t(d.role)}
                </button>
              ))}
            </div>
          </div>
        </form>
      </section>
    </div>
  )
}
