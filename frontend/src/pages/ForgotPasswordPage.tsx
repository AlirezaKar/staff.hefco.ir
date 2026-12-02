import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthFlowLayout } from '../components/AuthFlowLayout'
import { useI18n } from '../lib/i18n'
import { requestHrPasswordReset, requestRecoveryCode, resendPasswordResetLink, verifyRecoveryCode, verifyRecoveryProfile, type RecoveryTeam } from '../features/auth/api/authFlowApi'

type Stage = 'methods' | 'hr' | 'email' | 'code' | 'profile' | 'link-sent'

export default function ForgotPasswordPage() {
  const { t } = useI18n()
  const [stage, setStage] = useState<Stage>('methods')
  const [hrIdentifier, setHrIdentifier] = useState('')
  const [hrRequestSent, setHrRequestSent] = useState(false)
  const [email, setEmail] = useState('')
  const [challengeId, setChallengeId] = useState('')
  const [code, setCode] = useState('')
  const [identityToken, setIdentityToken] = useState('')
  const [teams, setTeams] = useState<RecoveryTeam[]>([])
  const [role, setRole] = useState('')
  const [teamId, setTeamId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [resendSeconds, setResendSeconds] = useState(0)
  const [resendDeadline, setResendDeadline] = useState<number | null>(null)
  const codeInputs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    if ((stage !== 'code' && stage !== 'link-sent') || resendDeadline === null) return
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((resendDeadline - Date.now()) / 1000))
      setResendSeconds(seconds)
      if (seconds === 0) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [stage, resendDeadline])

  const startResendCountdown = () => {
    setResendDeadline(Date.now() + 60_000)
    setResendSeconds(60)
  }

  const startCodeFlow = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await requestRecoveryCode(email.trim())
      setChallengeId(result.challenge_id)
      setCode('')
      startResendCountdown()
      setStage('code')
    } catch {
      setError(t('recovery_request_failed'))
    } finally {
      setBusy(false)
    }
  }

  const resendRecoveryCode = async () => {
    setBusy(true)
    setError('')
    try {
      const result = await requestRecoveryCode(email.trim())
      setChallengeId(result.challenge_id)
      setCode('')
      startResendCountdown()
      codeInputs.current[0]?.focus()
    } catch {
      setError(t('recovery_request_failed'))
    } finally {
      setBusy(false)
    }
  }

  const resendResetLink = async () => {
    setBusy(true)
    setError('')
    try {
      await resendPasswordResetLink(challengeId, identityToken)
      startResendCountdown()
    } catch {
      setError(t('recovery_request_failed'))
    } finally {
      setBusy(false)
    }
  }

  const resendControl = (onResend: () => Promise<void>) => resendSeconds > 0 ? (
    <p className="auth-flow-hint" role="status">
      {t('recovery_resend_countdown').replace('{seconds}', String(resendSeconds))}
    </p>
  ) : (
    <button className="auth-flow-text-button" type="button" disabled={busy} onClick={() => void onResend()}>
      {t('recovery_resend_email')}
    </button>
  )

  const startHrRequest = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await requestHrPasswordReset(hrIdentifier.trim())
      setHrRequestSent(true)
    } catch {
      setError(t('recovery_request_failed'))
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async (event: React.FormEvent) => {
    event.preventDefault()
    if (code.length !== 6) return
    setBusy(true)
    setError('')
    try {
      const result = await verifyRecoveryCode(challengeId, code)
      setIdentityToken(result.identity_token)
      setTeams(result.teams)
      setTeamId(result.teams.length ? '' : 'none')
      setResendDeadline(null)
      setResendSeconds(0)
      setStage('profile')
    } catch {
      setError(t('recovery_code_invalid'))
      setCode('')
      codeInputs.current[0]?.focus()
    } finally {
      setBusy(false)
    }
  }

  const submitProfile = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await verifyRecoveryProfile({
        challenge_id: challengeId,
        identity_token: identityToken,
        email: email.trim(),
        role,
        team_id: teamId && teamId !== 'none' ? Number(teamId) : null,
      })
      startResendCountdown()
      setStage('link-sent')
    } catch {
      setError(t('recovery_profile_mismatch'))
    } finally {
      setBusy(false)
    }
  }

  const onCodeChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, '')
    if (digits.length > 1) {
      const pasted = digits.slice(0, 6)
      setCode(pasted)
      codeInputs.current[Math.min(pasted.length, 5)]?.focus()
      return
    }
    const next = code.slice(0, index) + (digits || '') + code.slice(index + 1)
    setCode(next.slice(0, 6))
    if (digits && index < 5) codeInputs.current[index + 1]?.focus()
  }

  const content = () => {
    if (stage === 'methods') return (
      <div className="recovery-methods">
        <p className="auth-flow-instruction">{t('recovery_choose_method')}</p>
        <button className="recovery-method" type="button" onClick={() => setStage('hr')}>
          <span className="recovery-method-icon">♙</span>
          <span><b>{t('recovery_contact_hr')}</b><small>{t('recovery_contact_hr_sub')}</small></span>
          <span aria-hidden="true">→</span>
        </button>
        <button className="recovery-method" type="button" onClick={() => setStage('email')}>
          <span className="recovery-method-icon">✉</span>
          <span><b>{t('recovery_email_method')}</b><small>{t('recovery_email_method_sub')}</small></span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    )

    if (stage === 'hr') return hrRequestSent ? (
      <div className="auth-flow-note auth-flow-success">
        <span aria-hidden="true">♙</span>
        <p>{t('recovery_hr_request_sent')}</p>
      </div>
    ) : (
      <form className="auth-flow-form" onSubmit={startHrRequest}>
        <p className="auth-flow-instruction">{t('recovery_contact_hr_message')}</p>
        <label className="field">
          <span>{t('recovery_hr_identifier')}</span>
          <input
            type="text"
            autoComplete="username"
            value={hrIdentifier}
            onChange={(event) => setHrIdentifier(event.target.value)}
            required
          />
        </label>
        {error && <p className="auth-flow-error" role="alert">{error}</p>}
        <button className="btn auth-flow-primary" disabled={busy}>{busy ? t('loading') : t('recovery_hr_submit')}</button>
      </form>
    )

    if (stage === 'email') return (
      <form className="auth-flow-form" onSubmit={startCodeFlow}>
        <p className="auth-flow-instruction">{t('recovery_email_intro')}</p>
        <label className="field"><span>{t('email')}</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        {error && <p className="auth-flow-error" role="alert">{error}</p>}
        <button className="btn auth-flow-primary" disabled={busy}>{busy ? t('loading') : t('recovery_send_code')}</button>
      </form>
    )

    if (stage === 'code') return (
      <form className="auth-flow-form" onSubmit={submitCode}>
        <p className="auth-flow-instruction">{t('recovery_code_sent').replace('{email}', email)}</p>
        <div className="otp-grid" role="group" dir="ltr" aria-label={t('recovery_code_label')}>
          {Array.from({ length: 6 }, (_, index) => <input
            key={index}
            ref={(element) => { codeInputs.current[index] = element }}
            aria-label={`${t('recovery_digit')} ${index + 1}`}
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            value={code[index] || ''}
            onChange={(event) => onCodeChange(index, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Backspace' && !code[index] && index > 0) codeInputs.current[index - 1]?.focus()
              if (event.key === 'ArrowLeft' && index > 0) codeInputs.current[index - 1]?.focus()
              if (event.key === 'ArrowRight' && index < 5) codeInputs.current[index + 1]?.focus()
            }}
            onPaste={(event) => {
              const text = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
              if (text) { event.preventDefault(); setCode(text); codeInputs.current[Math.min(text.length, 5)]?.focus() }
            }}
            required
          />)}
        </div>
        {error && <p className="auth-flow-error" role="alert">{error}</p>}
        <button className="btn auth-flow-primary" disabled={busy || code.length !== 6}>{busy ? t('loading') : t('recovery_verify_code')}</button>
        {resendControl(resendRecoveryCode)}
        <button className="auth-flow-text-button" type="button" disabled={busy} onClick={() => setStage('email')}>{t('recovery_change_email')}</button>
      </form>
    )

    if (stage === 'profile') return (
      <form className="auth-flow-form" onSubmit={submitProfile}>
        <p className="auth-flow-instruction">{t('recovery_profile_intro')}</p>
        <label className="field"><span>{t('email')}</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label className="field"><span>{t('position')}</span><select value={role} onChange={(event) => setRole(event.target.value)} required>
          <option value="">{t('select_role')}</option>
          <option value="ceo">{t('role_ceo')}</option><option value="hr">{t('role_hr')}</option><option value="leader">{t('role_leader')}</option><option value="member">{t('role_member')}</option>
        </select></label>
        <label className="field"><span>{t('team')}</span><select value={teamId} onChange={(event) => setTeamId(event.target.value)} required>
          {teams.length ? <option value="">{t('select_team')}</option> : <option value="none">{t('no_team_assigned')}</option>}
          {teams.map((team) => <option value={team.id} key={team.id}>{team.name}</option>)}
        </select></label>
        {error && <p className="auth-flow-error" role="alert">{error}</p>}
        <button className="btn auth-flow-primary" disabled={busy || !role || (teams.length > 0 && !teamId)}>{busy ? t('loading') : t('recovery_verify_identity')}</button>
      </form>
    )

    return (
      <>
        <div className="auth-flow-note auth-flow-success">
          <span aria-hidden="true">✉</span>
          <p>{t('recovery_link_sent').replace('{email}', email)}</p>
        </div>
        {error && <p className="auth-flow-error" role="alert">{error}</p>}
        {resendControl(resendResetLink)}
      </>
    )
  }

  const title = stage === 'hr' ? t('recovery_contact_hr') : stage === 'code' ? t('recovery_verify_code') : stage === 'profile' ? t('recovery_verify_identity') : stage === 'link-sent' ? t('recovery_check_email') : t('forgot_password')
  const subtitle = stage === 'link-sent' ? t('recovery_link_sent_sub') : stage === 'hr' ? t('recovery_contact_hr_sub') : t('recovery_page_sub')

  return (
    <AuthFlowLayout title={title} subtitle={subtitle}>
      {content()}
      <div className="auth-flow-bottom-links">
        {(stage === 'email' || stage === 'code' || stage === 'profile' || stage === 'link-sent' || stage === 'hr') && <button className="auth-flow-text-button" type="button" onClick={() => { setStage('methods'); setError(''); setHrRequestSent(false); setResendDeadline(null); setResendSeconds(0) }}>{t('back')}</button>}
        <Link to="/login">{t('back_to_login')}</Link>
      </div>
    </AuthFlowLayout>
  )
}
