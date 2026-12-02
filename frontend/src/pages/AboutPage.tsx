import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { SocialLinks } from '../components/SocialLinks'
import { useI18n } from '../lib/i18n'
import { fetchPeople } from '../features/teams/api/teamsApi'
import type { User } from '../lib/types'

const valueKeys = ['about_value_ownership','about_value_transparency','about_value_respect','about_value_learning'] as const
const valueDescKeys = ['about_value_ownership_desc','about_value_transparency_desc','about_value_respect_desc','about_value_learning_desc'] as const
const valueIcons = ['◈','◉','♡','↗']

type Dept = 'all' | 'leadership' | 'people' | 'team'

const deptOf = (person: User): Exclude<Dept, 'all'> =>
  person.position === 'hr' ? 'people' : person.position === 'member' ? 'team' : 'leadership'

export default function AboutPage() {
  const { t } = useI18n()
  const [people, setPeople] = useState<User[]>([])
  const [dept, setDept] = useState<Dept>('all')
  useEffect(() => { let alive = true; fetchPeople().then((data) => { if (alive) setPeople(data) }).catch(() => undefined); return () => { alive = false } }, [])

  const counts = useMemo(() => ({
    all: people.length,
    leadership: people.filter((p) => deptOf(p) === 'leadership').length,
    people: people.filter((p) => deptOf(p) === 'people').length,
    team: people.filter((p) => deptOf(p) === 'team').length,
  }), [people])

  const shown = dept === 'all' ? people : people.filter((p) => deptOf(p) === dept)

  const roleLabel = (person: User) =>
    person.position === 'ceo' ? t('role_ceo') : person.position === 'hr' ? t('role_hr') : person.position === 'leader' ? t('role_leader') : t('role_member')

  return <div className="about-page">
    <PageHeader eyebrow={t('about')} title={t('about_title')} sub={t('about_sub')} />
    <section className="about-hero card">
      <div className="about-copy"><span className="about-eyebrow">✦ {t('about_story')}</span><h2>{t('about_hero_title')}</h2><p>{t('about_hero_copy')}</p><p>{t('about_hero_copy2')}</p>
        <div className="about-links"><Link to="/policies" className="btn ghost">◈ {t('company_policies')}</Link><Link to="/contacts" className="btn green">♙ {t('contacts')}</Link></div>
      </div>
      <div className="about-stats"><div><b>{people.length}</b><span>{t('people')}</span></div><div><b>{new Set(people.map((p) => p.position)).size}</b><span>{t('about_roles')}</span></div><div><b>7</b><span>{t('about_languages')}</span></div><div><b>24/7</b><span>{t('about_connected')}</span></div></div>
    </section>
    <section className="about-section"><header><span>✦</span><div><h2>{t('about_mission_vision')}</h2><p>{t('about_mission_vision_sub')}</p></div></header><div className="about-purpose-grid"><article className="card"><span>◎</span><h3>{t('about_mission')}</h3><p>{t('about_mission_copy')}</p></article><article className="card"><span>↗</span><h3>{t('about_vision')}</h3><p>{t('about_vision_copy')}</p></article></div></section>
    <section className="about-section"><header><span>♡</span><div><h2>{t('about_values')}</h2><p>{t('about_values_sub')}</p></div></header><div className="about-values-grid">{valueKeys.map((key, i) => <article className="card about-value-card" key={key}><span>{valueIcons[i]}</span><h3>{t(key)}</h3><p>{t(valueDescKeys[i])}</p></article>)}</div></section>
    <section className="about-section"><header><span>◉</span><div><h2>{t('about_team')}</h2><p>{t('about_team_sub')}</p></div><Link to="/contacts" className="about-view-all">{t('about_view_directory')} →</Link></header>
      <div className="staff-chips" role="group" aria-label={t('about_team')}>
        {(['all','leadership','people','team'] as const).map((d) => (
          <button key={d} className={`staff-chip ${dept === d ? 'active' : ''}`} onClick={() => setDept(d)}>
            {t(({ all: 'filter_all', leadership: 'dept_leadership', people: 'dept_people', team: 'dept_team' } as const)[d])} · {counts[d]}
          </button>
        ))}
      </div>
      {people.length ? <div className="staff-grid">
        {shown.map((person, i) => {
          const name = person.full_name || person.username
          return (
            <article className="staff-card" key={person.id}>
              <div className={`staff-visual g${(i % 12) + 1}`}>
                {person.profile_picture ? (
                  <img className="staff-photo" src={person.profile_picture} alt={name} />
                ) : (
                  <span className="staff-avatar">{person.initials}</span>
                )}
                <span className="staff-ring" />
              </div>
              <div className="staff-plate">
                <div className="staff-plate-text">
                  <strong>{name}</strong>
                  <span>{roleLabel(person)}</span>
                </div>
                <div className="staff-actions">
                  {person.email && (
                    <a className="staff-action-btn" href={`mailto:${person.email}`} title={person.email} aria-label={`${t('email')} — ${name}`}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2.5" /><polyline points="22,6.5 12,13.5 2,6.5" /></svg>
                    </a>
                  )}
                  <SocialLinks links={person.social_links} name={name} />
                </div>
              </div>
            </article>
          )
        })}
      </div> : <div className="card about-no-team">{t('no_contacts')}</div>}
    </section>
  </div>
}
