import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../lib/i18n'
import { fetchHRPasswordResetRequest, type HRPasswordResetRequest } from '../features/accounts/api/passwordResetApi'

const roleKeys: Record<string, 'role_ceo' | 'role_hr' | 'role_leader' | 'role_member'> = {
  ceo: 'role_ceo',
  hr: 'role_hr',
  leader: 'role_leader',
  member: 'role_member',
}

export default function HRPasswordResetRequestPage() {
  const { requestId = '' } = useParams()
  const { lang, t } = useI18n()
  const [request, setRequest] = useState<HRPasswordResetRequest | null>(null)
  const [loading, setLoading] = useState(true)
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

  const formatDate = (value: string | null) => value
    ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
    : t('not_provided')

  const profile = request?.requester
  const positionKey = profile?.position ? roleKeys[profile.position] : undefined
  const resetPath = `/hr/password-reset-requests/${requestId}/reset`

  return (
    <>
      <PageHeader
        eyebrow={t('role_hr')}
        title={t('hr_password_reset_request')}
        sub={t('hr_password_reset_request_sub')}
        action={<Link className="btn ghost" to="/">{t('back')}</Link>}
      />
      {loading && <div className="skeleton" style={{ maxWidth: 520 }} />}
      {!loading && error && <section className="card" role="alert" style={{ padding: 18 }}>{error}</section>}
      {request && profile && (
        <div className="stack" style={{ maxWidth: 900 }}>
          <section className="card">
            <div className="cardtop">
              <h2>{t('hr_requester_profile')}</h2>
              <span className={`pill ${request.status === 'completed' ? 'done' : 'review'}`}>
                {request.status === 'completed' ? t('hr_request_completed') : t('hr_request_pending')}
              </span>
            </div>
            <dl className="kv" style={{ gridTemplateColumns: 'minmax(110px, 170px) minmax(0, 1fr)', padding: '0 19px 18px' }}>
              <dt>{t('hr_full_name')}</dt><dd>{profile.full_name}</dd>
              <dt>{t('hr_username')}</dt><dd>{profile.username}</dd>
              <dt>{t('hr_work_email')}</dt><dd>{profile.email || t('not_provided')}</dd>
              <dt>{t('hr_phone')}</dt><dd>{profile.phone || t('not_provided')}</dd>
              <dt>{t('hr_position')}</dt><dd>{positionKey ? t(positionKey) : t('not_provided')}</dd>
              <dt>{t('hr_manager')}</dt><dd>{profile.manager || t('not_provided')}</dd>
              <dt>{t('hr_teams')}</dt><dd>{profile.teams.length ? profile.teams.join(', ') : t('no_team_assigned')}</dd>
              <dt>{t('hr_joined')}</dt><dd>{formatDate(profile.date_joined)}</dd>
              <dt>{t('hr_requested_at')}</dt><dd>{formatDate(request.created_at)}</dd>
              {request.resolved_at && <><dt>{t('hr_resolved_at')}</dt><dd>{formatDate(request.resolved_at)}{request.resolved_by ? ` · ${request.resolved_by.full_name}` : ''}</dd></>}
            </dl>
          </section>

          <section className="card">
            <div className="cardtop">
              <h2>{t('hr_password_reset_history')}</h2>
              <span className="pill muted">{t('hr_password_reset_count')}: {request.reset_count}</span>
            </div>
            <div className="activity">
              {request.audit_history.length === 0 && <p className="muted">{t('hr_no_reset_history')}</p>}
              {request.audit_history.map((entry) => (
                <div className="event" key={entry.id}>
                  <b>#{entry.reset_number} · {entry.action === 'password_reset_hr' ? t('hr_reset_action') : t('hr_self_service_reset_action')}</b>
                  <div className="muted">{formatDate(entry.created_at)} · {t('hr_reset_by')}: {entry.actor_name || t('not_provided')}</div>
                </div>
              ))}
            </div>
          </section>

          {request.status === 'pending' && profile.id !== null && (
            <div><Link className="btn green" to={resetPath}>{t('hr_reset_password')}</Link></div>
          )}
        </div>
      )}
    </>
  )
}
