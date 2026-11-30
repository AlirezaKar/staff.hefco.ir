import { useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useToast } from '../components/Toast'
import { fetchPreferences, updatePreferences } from '../features/notifications/api/notificationsApi'
import { DarkModeToggle } from '../features/settings/components/DarkModeToggle'
import { updateUser } from '../features/auth/api/authApi'
import type { Preferences } from '../lib/types'

export default function SettingsPage() {
  const { t, lang, setLang } = useI18n()
  const { user, logout, refreshUser } = useAuth()
  const toast = useToast()
  const [prefs, setPrefs] = useState<Preferences | null>(null)
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark')

  useEffect(() => {
    void fetchPreferences().then(setPrefs).catch(() => undefined)
  }, [])

  // keep the visible switch in sync with the header toggle
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.getAttribute('data-theme') === 'dark'))
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])

  const save = async (patch: Partial<Preferences>) => {
    if (!prefs) return
    const next = { ...prefs, ...patch }
    setPrefs(next)
    try {
      setPrefs(await updatePreferences(patch))
      toast(t('saved'))
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Failed to save')
    }
  }

  const Toggle = ({ on, onClick }: { on: boolean; onClick: () => void }) => (
    <button className={`switch ${on ? '' : 'off'}`} onClick={onClick} aria-pressed={on} />
  )

  return (
    <>
      <PageHeader eyebrow="Workspace" title={t('settings')} sub={t('settings_sub')} />
      <div className="grid2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <section className="card">
            <div className="cardtop">
              <h2>{t('notif_prefs')}</h2>
            </div>
            <div className="setting">
              <span>
                <b>{t('in_app')}</b>
                <small className="muted">Toast + bell notifications inside the platform.</small>
              </span>
              <Toggle on={!!prefs?.in_app} onClick={() => void save({ in_app: !prefs?.in_app })} />
            </div>
            <div className="setting">
              <span>
                <b>{t('digest')}</b>
                <small className="muted">Scheduled summary email of unread activity.</small>
              </span>
              <Toggle on={!!prefs?.email_digest} onClick={() => void save({ email_digest: !prefs?.email_digest })} />
            </div>
            <div className="setting">
              <span>
                <b>{t('mentions')}</b>
                <small className="muted">Always highlight @mentions as urgent.</small>
              </span>
              <Toggle on={!!prefs?.mentions} onClick={() => void save({ mentions: !prefs?.mentions })} />
            </div>
            <div className="setting">
              <span>
                <b>{t('edits')}</b>
                <small className="muted">Notify me when a task I follow is edited.</small>
              </span>
              <Toggle on={!!prefs?.minor_edits} onClick={() => void save({ minor_edits: !prefs?.minor_edits })} />
            </div>
            <div className="setting">
              <span>
                <b>{t('digest_cadence')}</b>
                <small className="muted">How often the summary is delivered.</small>
              </span>
              <select className="filter" value={prefs?.digest_cadence ?? 'daily'} onChange={(e) => void save({ digest_cadence: e.target.value as Preferences['digest_cadence'] })}>
                <option value="off">{t('off')}</option>
                <option value="daily">{t('daily')}</option>
                <option value="weekly">{t('weekly')}</option>
              </select>
            </div>
          </section>

          <section className="card">
            <div className="cardtop">
              <h2>{t('language')} & appearance</h2>
            </div>
            <div className="setting">
              <span>
                <b>{t('language')}</b>
                <small className="muted">English / فارسی with full RTL layout.</small>
              </span>
              <select className="filter" value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'fa')}>
                <option value="en">EN · English</option>
                <option value="fa">FA · فارسی</option>
              </select>
            </div>
            <div className="setting">
              <span>
                <b>{t('dark')}</b>
                <small className="muted">{dark ? 'Dark theme enabled' : 'Light theme enabled'}</small>
              </span>
              <DarkModeToggle />
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="cardtop">
              <h2>Profile</h2>
            </div>
            <div style={{ padding: '4px 19px 18px' }}>
              <div className="field">
                <label>Full name</label>
                <input value={`${user?.first_name ?? ''} ${user?.last_name ?? ''}`} readOnly />
              </div>
              <div className="field">
                <label>Email</label>
                <input value={user?.email ?? ''} readOnly />
              </div>
              <div className="field">
                <label>Position</label>
                <input value={user?.position ?? ''} readOnly />
              </div>
              <div className="field">
                <label>Phone</label>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+98 …" />
              </div>
              <button
                className="btn ghost"
                onClick={async () => {
                  if (!user) return
                  try {
                    await updateUser(user.id, { phone })
                    await refreshUser()
                    toast(t('saved'))
                  } catch (e) {
                    toast(e instanceof Error ? e.message : 'Failed')
                  }
                }}
              >
                {t('save')}
              </button>
            </div>
          </section>
          <section className="card">
            <div className="setting">
              <span>
                <b>{t('logout')}</b>
                <small className="muted">Refresh token cookie is cleared on sign out.</small>
              </span>
              <button className="btn danger" onClick={() => void logout()}>
                {t('logout')}
              </button>
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
