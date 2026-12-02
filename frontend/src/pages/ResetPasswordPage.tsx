import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthFlowLayout } from '../components/AuthFlowLayout'
import { finishPasswordReset } from '../features/auth/api/authFlowApi'
import { useI18n } from '../lib/i18n'

export default function ResetPasswordPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const challengeId = params.get('challenge') || ''
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!challengeId || !token) {
    return (
      <AuthFlowLayout title={t('reset_link_invalid')} subtitle={t('reset_link_invalid_sub')}>
        <Link className="btn auth-flow-primary" to="/forgot-password">{t('forgot_password')}</Link>
      </AuthFlowLayout>
    )
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (password !== confirmation) { setError(t('passwords_do_not_match')); return }
    setBusy(true)
    try {
      await finishPasswordReset({ challenge_id: challengeId, token, new_password: password, confirm_password: confirmation })
      navigate('/login?reset=success', { replace: true })
    } catch {
      setError(t('password_reset_failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFlowLayout title={t('reset_password')} subtitle={t('reset_password_sub')}>
      <form className="auth-flow-form" onSubmit={submit}>
        <label className="field"><span>{t('new_password')}</span><input type="password" autoComplete="new-password" minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        <label className="field"><span>{t('confirm_password')}</span><input type="password" autoComplete="new-password" minLength={10} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required /></label>
        <p className="auth-flow-hint">{t('password_requirements')}</p>
        {error && <p className="auth-flow-error" role="alert">{error}</p>}
        <button className="btn auth-flow-primary" disabled={busy}>{busy ? t('loading') : t('finish')}</button>
      </form>
      <div className="auth-flow-bottom-links"><Link to="/login">{t('back_to_login')}</Link></div>
    </AuthFlowLayout>
  )
}
