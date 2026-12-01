import { useMemo, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Modal } from '../components/Modal'
import { useI18n } from '../lib/i18n'

type Policy = { category: string; icon: string; title: string; summary: string; owner: string; version: string; points: string[] }
const policies: Policy[] = [
  { category: 'People', icon: '♙', title: 'Code of conduct', summary: 'Shared expectations for respectful, responsible collaboration with coworkers and partners.', owner: 'People Operations', version: '1.0', points: ['Treat colleagues with respect and fairness.', 'Raise concerns through your manager or People Operations.', 'Protect confidential information entrusted to you.'] },
  { category: 'Security', icon: '◇', title: 'Information security', summary: 'Practical safeguards for company accounts, devices, systems, and information.', owner: 'IT', version: '1.0', points: ['Use strong, unique credentials and enable multi-factor authentication where available.', 'Store work documents only in approved systems.', 'Report suspected security incidents promptly.'] },
  { category: 'Workplace', icon: '⌂', title: 'Flexible work', summary: 'Guidance for coordinating schedules, availability, and remote work across teams.', owner: 'People Operations', version: '1.0', points: ['Agree on team availability and meeting expectations together.', 'Keep your calendar and work status up to date.', 'Follow local workplace and equipment requirements.'] },
  { category: 'People', icon: '♡', title: 'Respectful workplace', summary: 'Our commitment to a welcoming workplace free from harassment and discrimination.', owner: 'People Operations', version: '1.0', points: ['Harassment and discrimination are not acceptable.', 'Concerns can be raised confidentially with People Operations.', 'Retaliation for good-faith reporting is prohibited.'] },
  { category: 'Privacy', icon: '▣', title: 'Privacy and data handling', summary: 'Guidance for responsibly collecting, accessing, sharing, and retaining personal data.', owner: 'Administration', version: '1.0', points: ['Access only the data needed for your work.', 'Share personal information only with authorized recipients.', 'Contact your manager if information may have been exposed.'] },
  { category: 'Finance', icon: '▤', title: 'Business expenses', summary: 'Keep work-related purchases transparent, necessary, and supported by receipts.', owner: 'Finance', version: '1.0', points: ['Obtain approval before making significant purchases.', 'Submit accurate expenses with supporting documentation.', 'Ask Finance when an expense is unclear.'] },
]
const categories = ['All', ...Array.from(new Set(policies.map((policy) => policy.category)))]
export default function PoliciesPage() {
  const { t } = useI18n()
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Policy | null>(null)
  const visible = useMemo(() => policies.filter((p) => (category === 'All' || p.category === category) && `${p.title} ${p.summary} ${p.category} ${p.owner}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [category, query])
  return <div className="policies-page">
    <PageHeader eyebrow={t('company_policies')} title={t('company_policies')} sub={t('policies_sub')} />
    <section className="policy-intro card"><div><span className="policy-intro-icon">◈</span><div><b>{t('policies_intro_title')}</b><p>{t('policies_intro_sub')}</p></div></div><label className="policy-search"><span>⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('policy_search')} aria-label={t('policy_search')} /></label></section>
    <div className="policy-filters" role="group" aria-label={t('policy_categories')}>{categories.map((name) => <button key={name} className={`policy-filter${category === name ? ' selected' : ''}`} onClick={() => setCategory(name)}>{name === 'All' ? t('all') : name}</button>)}</div>
    <p className="policy-result-count">{visible.length} · {t('company_policies').toLocaleLowerCase()}</p>
    {visible.length ? <div className="policy-grid">{visible.map((p) => <button className="policy-card" key={p.title} onClick={() => setSelected(p)}>
      <div className="policy-card-head"><span className="policy-icon">{p.icon}</span><span className="policy-category">{p.category}</span></div><h2>{p.title}</h2><p className="policy-summary">{p.summary}</p><div className="policy-card-foot"><span>{t('policy_version')} {p.version} · {p.owner}</span><b>{t('read_policy')} →</b></div>
    </button>)}</div> : <div className="card contacts-empty"><span>⌕</span><h2>{t('no_matching_policies')}</h2><p>{t('contacts_try_again')}</p></div>}
    {selected && <Modal onClose={() => setSelected(null)} title={selected.title}>
      <div className="policy-detail"><span className="policy-category">{selected.category}</span><p>{selected.summary}</p><h3>{t('policy_guidelines')}</h3><ul>{selected.points.map((point) => <li key={point}>{point}</li>)}</ul><p className="policy-owner">{t('policy_owner')}: {selected.owner} · {t('policy_version')} {selected.version}</p></div>
    </Modal>}
  </div>
}
