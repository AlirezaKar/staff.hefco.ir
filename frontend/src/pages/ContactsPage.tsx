import { useEffect, useMemo, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../lib/i18n'
import type { User } from '../lib/types'
import { fetchPeople } from '../features/teams/api/teamsApi'

const roleLabels: Record<string, string> = { ceo: 'role_ceo', hr: 'role_hr', leader: 'role_leader', member: 'role_member' }

export default function ContactsPage() {
  const { t } = useI18n()
  const [people, setPeople] = useState<User[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    fetchPeople().then((results) => { if (alive) setPeople(results) }).catch(() => { if (alive) setPeople([]) }).finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return people.filter((person) => [person.full_name, person.username, person.email, person.position].some((value) => value?.toLocaleLowerCase().includes(needle)))
  }, [people, query])
  return <div className="contacts-page">
    <PageHeader eyebrow={t('nav_collaboration')} title={t('contacts')} sub={t('contacts_sub')} />
    <div className="contacts-toolbar">
      <label className="contacts-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('contacts_search')} aria-label={t('contacts_search')} /></label>
      <span className="contacts-count">{filtered.length} · {t('people').toLocaleLowerCase()}</span>
    </div>
    {loading ? <div className="contacts-grid">{[1,2,3].map((n) => <div className="card skeleton" key={n} />)}</div> : filtered.length ? <div className="contacts-grid">
      {filtered.map((person) => <article className="contact-card" key={person.id}>
        <div className="contact-card-top"><Avatar name={person.full_name} initials={person.initials} src={person.profile_picture} /><span className="contact-presence" title={t('active')} /></div>
        <h2>{person.full_name || person.username}</h2><p className="contact-role">{t((roleLabels[person.position] || 'role_member') as never)}</p>
        {person.email ? <a className="contact-email" href={`mailto:${person.email}`} title={person.email}>✉ <span>{person.email}</span></a> : <span className="contact-email muted">{t('not_provided')}</span>}
      </article>)}
    </div> : <div className="card contacts-empty"><span>⌕</span><h2>{query ? t('no_matching_contacts') : t('no_contacts')}</h2><p>{query ? t('contacts_try_again') : t('contacts_sub')}</p></div>}
  </div>
}
