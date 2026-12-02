import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../lib/i18n'
import { fetchHRPasswordResetRequest, resetPasswordFromHRRequest, type HRPasswordResetRequest } from '../features/accounts/api/passwordResetApi'

export default function HRPasswordResetFormPage() {
  const { requestId = '' } = useParams()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [request, setRequest] = useState<HRPasswordResetRequest | null>(null)
  const [loading, setLoading] = useState(true)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const id = Number(requestId)
    if (!Number.isSafeInteger(id) || id < 1) {
      setError(t('hr_request_missing'))
      setLoading(false)
      return
    }
    let active = true
    fetchHRPasswordResetRequest(id)
      .then((data) => { if (active) setRequest(data) })
      .catch(() => { if (active) setError(t('hr_request_load_failed')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [requestId, t])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (password !== confirmation) {
      setError(t('passwords_do_not_match'))
      return
    }
    const id = Number(requestId)
    setBusy(true)
    try {
      await resetPasswordFromHRRequest(id, { new_password: password, confirm_password: confirmation })
      navigate(`/hr/password-reset-requests/${id}`, { replace: true })
    } catch {
      setError(t('hr_password_reset_failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        eyebrow={t('role_hr')}
        title={t('hr_password_reset_form_title')}
        sub={t('hr_password_reset_sub')}
        action={<Link className="btn ghost" to={`/hr/password-reset-requests/${requestId}`}>{t('hr_back_to_request')}</Link>}
      />
      {loading && <div className="skeleton" style={{ maxWidth: 520 }} />}
      {!loading && error && !request && <section className="card" role="alert" style={{ padding: 18 }}>{error}</section>}
      {request && (
        <section className="card" style={{ maxWidth: 560, padding: 20 }}>
          <p className="auth-flow-instruction">
            {t('hr_resetting_account')}: <b>{request.requester.full_name}</b> ({request.requester.username})
          </p>
          {request.status === 'completed' ? (
            <div className="auth-flow-note auth-flow-success">
              <span aria-hidden="true">✓</span>
              <p>{t('hr_request_completed')}</p>
            </div>
          ) : (
            <form className="auth-flow-form" onSubmit={submit}>
              <label className="field">
                <span>{t('new_password')}</span>
                <input type="password" autoComplete="new-password" minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} required />
              </label>
              <label className="field">
                <span>{t('confirm_password')}</span>
                <input type="password" autoComplete="new-password" minLength={10} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required />
              </label>
              <p className="auth-flow-hint">{t('password_requirements')}</p>
              {error && <p className="auth-flow-error" role="alert">{error}</p>}
              <button className="btn green" disabled={busy}>{busy ? t('loading') : t('hr_reset_password')}</button>
            </form>
          )}
        </section>
      )}
    </>
  )
}
