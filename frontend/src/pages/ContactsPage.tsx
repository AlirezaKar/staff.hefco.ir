import { useEffect, useMemo, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { PageHeader } from '../components/PageHeader'
import { SocialLinks } from '../components/SocialLinks'
import { useI18n } from '../lib/i18n'
import type { CompanyInfo, User } from '../lib/types'
import { fetchCompanyInfo, fetchPeople } from '../features/teams/api/teamsApi'

const roleLabels: Record<string, string> = { ceo: 'role_ceo', hr: 'role_hr', leader: 'role_leader', member: 'role_member' }

export default function ContactsPage() {
  const { t } = useI18n()
  const [people, setPeople] = useState<User[]>([])
  const [company, setCompany] = useState<CompanyInfo | null>(null)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    fetchPeople().then((results) => { if (alive) setPeople(results) }).catch(() => { if (alive) setPeople([]) }).finally(() => { if (alive) setLoading(false) })
    fetchCompanyInfo().then((info) => { if (alive) setCompany(info) }).catch(() => undefined)
    return () => { alive = false }
  }, [])
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return people.filter((person) => [person.full_name, person.username, person.email, person.phone, person.position, ...(person.social_links || []).map((link) => link.label)].some((value) => value?.toLocaleLowerCase().includes(needle)))
  }, [people, query])
  const hasCompanyDetails = company && (company.email || company.phone || company.address || company.website || company.working_hours)
  return <div className="contacts-page">
    <PageHeader eyebrow={t('nav_collaboration')} title={t('contacts')} sub={t('contacts_sub')} />
    {company && (
      <section className="company-info card">
        <header>
          <span className="company-info-icon">◈</span>
          <div>
            <h2>{company.name}</h2>
            <p>{t('company_info_sub')}</p>
          </div>
        </header>
        <dl className="company-info-grid">
          {company.email && <div><dt>{t('company_email')}</dt><dd><a href={`mailto:${company.email}`}>{company.email}</a></dd></div>}
          {company.phone && <div><dt>{t('company_phone')}</dt><dd><a href={`tel:${company.phone}`}>{company.phone}</a></dd></div>}
          {company.address && <div><dt>{t('company_address')}</dt><dd>{company.address}</dd></div>}
          {company.website && <div><dt>{t('company_website')}</dt><dd><a href={company.website} target="_blank" rel="noreferrer">{company.website}</a></dd></div>}
          {company.working_hours && <div><dt>{t('company_hours')}</dt><dd>{company.working_hours}</dd></div>}
        </dl>
        {!hasCompanyDetails && <p className="company-info-empty">{t('company_info_empty')}</p>}
      </section>
    )}
    <div className="contacts-toolbar">
      <label className="contacts-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('contacts_search')} aria-label={t('contacts_search')} /></label>
      <span className="contacts-count">{filtered.length} · {t('people').toLocaleLowerCase()}</span>
    </div>
    {loading ? <div className="contacts-grid">{[1,2,3].map((n) => <div className="card skeleton" key={n} />)}</div> : filtered.length ? <div className="contacts-grid">
      {filtered.map((person) => <article className="contact-card" key={person.id}>
        <div className="contact-card-top"><Avatar name={person.full_name} initials={person.initials} src={person.profile_picture} /><span className="contact-presence" title={t('active')} /></div>
        <h2>{person.full_name || person.username}</h2><p className="contact-role">{t((roleLabels[person.position] || 'role_member') as never)}</p>
        {person.email ? <a className="contact-email" href={`mailto:${person.email}`} title={person.email}>✉ <span>{person.email}</span></a> : <span className="contact-email muted">{t('not_provided')}</span>}
        {person.phone && <a className="contact-phone" href={`tel:${person.phone}`}>☎ <span>{person.phone}</span></a>}
        {person.social_links && person.social_links.length > 0 && (
          <div className="contact-socials"><SocialLinks links={person.social_links} name={person.full_name || person.username} /></div>
        )}
      </article>)}
    </div> : <div className="card contacts-empty"><span>⌕</span><h2>{query ? t('no_matching_contacts') : t('no_contacts')}</h2><p>{query ? t('contacts_try_again') : t('contacts_sub')}</p></div>}
  </div>
}
