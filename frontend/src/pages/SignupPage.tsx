import { Link } from 'react-router-dom'
import { AuthFlowLayout } from '../components/AuthFlowLayout'
import { useI18n } from '../lib/i18n'

export default function SignupPage() {
  const { t } = useI18n()
  return (
    <AuthFlowLayout title={t('sign_up')} subtitle={t('signup_sub')}>
      <div className="auth-flow-note">
        <span aria-hidden="true">♙</span>
        <p>{t('signup_invite_only')}</p>
      </div>
      <Link className="btn auth-flow-primary" to="/login">{t('back_to_login')}</Link>
    </AuthFlowLayout>
  )
}
