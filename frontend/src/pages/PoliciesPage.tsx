import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Modal } from '../components/Modal'
import { useI18n } from '../lib/i18n'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useToast } from '../components/Toast'
import { createPolicy, deletePolicy, fetchPolicies, updatePolicy, type CompanyPolicy } from '../features/policies/api/policiesApi'
const PolicyEditor = lazy(() => import('./PolicyEditor'))

const blankPolicy = (): Partial<CompanyPolicy> => ({ title: '', category: 'General', summary: '', content: '<p></p>', is_published: true })
export default function PoliciesPage() {
  const { t } = useI18n()
  const { user } = useAuth()
  const toast = useToast()
  const canManage = !!user && (user.is_superuser || user.position === 'ceo' || user.position === 'hr')
  const [policies, setPolicies] = useState<CompanyPolicy[]>([])
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<CompanyPolicy | null>(null)
  const [draft, setDraft] = useState<Partial<CompanyPolicy> | null>(null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showUnpublished, setShowUnpublished] = useState(false)
  const load = useCallback(async () => {
    try { setPolicies(await fetchPolicies()) } catch { toast(t('policies_load_error')) } finally { setLoading(false) }
  }, [toast, t])
  useEffect(() => { void load() }, [load])
  const categories = useMemo(() => ['All', ...Array.from(new Set(policies.map((p) => p.category || 'General')))], [policies])
  const visible = useMemo(() => policies.filter((p) => (showUnpublished || p.is_published) && (category === 'All' || p.category === category) && `${p.title} ${p.summary} ${p.category} ${p.content}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [policies, category, query, showUnpublished])
  const save = async () => {
    if (!draft?.title?.trim()) { toast(t('policy_title_required')); return }
    setSaving(true)
    try {
      if (draft.id) await updatePolicy(draft.id, draft)
      else await createPolicy(draft)
      setDraft(null); await load(); toast(t('policy_saved'))
    } catch { toast(t('policy_save_error')) } finally { setSaving(false) }
  }
  const remove = async (policy: CompanyPolicy) => {
    if (!window.confirm(t('policy_delete_confirm'))) return
    try { await deletePolicy(policy.id); setSelected(null); await load(); toast(t('policy_deleted')) } catch { toast(t('policy_save_error')) }
  }
  return <div className="policies-page">
    <PageHeader eyebrow={t('company_policies')} title={t('company_policies')} sub={t('policies_sub')} action={canManage ? <button className="btn green" onClick={() => setDraft(blankPolicy())}><i>+</i>{t('policy_add')}</button> : undefined} />
    <section className="policy-intro card"><div><span className="policy-intro-icon">◈</span><div><b>{t('policies_intro_title')}</b><p>{t('policies_intro_sub')}</p></div></div><label className="policy-search"><span>⌕</span><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('policy_search')} aria-label={t('policy_search')} /></label></section>
    {canManage && <label className="policy-drafts"><input type="checkbox" checked={showUnpublished} onChange={(e) => setShowUnpublished(e.target.checked)} />{t('show_unpublished')}</label>}
    <div className="policy-filters" role="group" aria-label={t('policy_categories')}>{categories.map((name) => <button key={name} className={`policy-filter${category === name ? ' selected' : ''}`} onClick={() => setCategory(name)}>{name === 'All' ? t('all') : name}</button>)}</div>
    <p className="policy-result-count">{visible.length} · {t('company_policies').toLocaleLowerCase()}</p>
    {loading ? <div className="policy-grid">{[1,2,3].map((n) => <div className="card skeleton" key={n} />)}</div> : visible.length ? <div className="policy-grid">{visible.map((policy) => <button className="policy-card" key={policy.id} onClick={() => setSelected(policy)}>
      <div className="policy-card-head"><span className="policy-icon">▤</span><span className="policy-category">{policy.category}</span></div><h2>{policy.title}</h2><p className="policy-summary">{policy.summary}</p><div className="policy-card-foot"><span>{t('policy_version')} {policy.version} · {policy.updated_by_name || policy.created_by_name}</span><b>{t('read_policy')} →</b></div>
      {!policy.is_published && <span className="policy-unpublished">{t('unpublished')}</span>}
    </button>)}</div> : <div className="card contacts-empty"><span>⌕</span><h2>{t('no_matching_policies')}</h2><p>{policies.length ? t('contacts_try_again') : t('no_policies_yet')}</p></div>}
    {selected && <Modal onClose={() => setSelected(null)} title={selected.title}>
      <div className="policy-detail"><span className="policy-category">{selected.category}</span><p>{selected.summary}</p><div className="policy-rendered-content" dangerouslySetInnerHTML={{ __html: selected.content }} /><p className="policy-owner">{t('policy_owner')}: {selected.updated_by_name || selected.created_by_name || '—'} · {t('policy_version')} {selected.version}</p><div className="policy-modal-actions">{canManage && <><button className="btn ghost" onClick={() => { setDraft({ ...selected }); setSelected(null) }}>{t('edit')}</button><button className="btn danger" onClick={() => void remove(selected)}>{t('delete')}</button></>}</div></div>
    </Modal>}
    {draft && <Modal onClose={() => !saving && setDraft(null)} title={draft.id ? t('policy_edit') : t('policy_add')}>
      <div className="policy-form">
        <label>{t('policy_title')}<input autoFocus maxLength={180} value={draft.title || ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
        <div className="policy-form-row"><label>{t('policy_category')}<input maxLength={80} value={draft.category || ''} onChange={(e) => setDraft({ ...draft, category: e.target.value })} /></label><label>{t('policy_summary')}<textarea maxLength={500} rows={2} value={draft.summary || ''} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} /></label></div>
        <label>{t('policy_content')}<Suspense fallback={<div className="skeleton" style={{ height: 240 }} />}><PolicyEditor value={draft.content || ''} onChange={(content) => setDraft((current) => current ? { ...current, content } : current)} /></Suspense></label>
        <label className="policy-publish-check"><input type="checkbox" checked={!!draft.is_published} onChange={(e) => setDraft({ ...draft, is_published: e.target.checked })} />{t('publish_policy')}</label>
        <div className="policy-form-actions"><button className="btn ghost" disabled={saving} onClick={() => setDraft(null)}>{t('cancel')}</button><button className="btn green" disabled={saving} onClick={() => void save()}>{saving ? t('saving') : t('save')}</button></div>
      </div>
    </Modal>}
  </div>
}
