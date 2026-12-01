import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../lib/i18n'
import { fetchPeople } from '../features/teams/api/teamsApi'
import type { User } from '../lib/types'

const valueKeys = ['about_value_ownership','about_value_transparency','about_value_respect','about_value_learning'] as const
const valueDescKeys = ['about_value_ownership_desc','about_value_transparency_desc','about_value_respect_desc','about_value_learning_desc'] as const
const valueIcons = ['◈','◉','♡','↗']
export default function AboutPage() {
  const { t } = useI18n()
  const [people, setPeople] = useState<User[]>([])
  useEffect(() => { let alive = true; fetchPeople().then((data) => { if (alive) setPeople(data) }).catch(() => undefined); return () => { alive = false } }, [])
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
      {people.length ? <div className="about-team-grid">{people.slice(0, 8).map((person) => <article className="card about-person" key={person.id}><Avatar name={person.full_name} initials={person.initials} src={person.profile_picture} /><div><b>{person.full_name || person.username}</b><span>{person.position === 'ceo' ? t('role_ceo') : person.position === 'hr' ? t('role_hr') : person.position === 'leader' ? t('role_leader') : t('role_member')}</span>{person.email && <a href={`mailto:${person.email}`}>{person.email}</a>}</div></article>)}</div> : <div className="card about-no-team">{t('no_contacts')}</div>}
    </section>
  </div>
}
