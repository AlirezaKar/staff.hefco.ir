import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { Avatar } from '../components/Avatar'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useI18n } from '../lib/i18n'
import { updateUser } from '../features/auth/api/authApi'
import { fetchPasskeys, registerPasskey, removePasskey, type PasskeySummary } from '../features/auth/api/authFlowApi'
import { fetchMemberships, fetchTeams } from '../features/teams/api/teamsApi'
import { useToast } from '../components/Toast'
import type { Membership, Team } from '../lib/types'
import { fmtDate } from '../lib/format'

const roleKey: Record<string, 'role_ceo' | 'role_hr' | 'role_leader' | 'role_member'> = { ceo: 'role_ceo', hr: 'role_hr', leader: 'role_leader', member: 'role_member' }

export default function ProfilePage() {
  const { user, refreshUser, logout } = useAuth()
  const { t, lang, setLang } = useI18n()
  const toast = useToast()
  const role = (position?: string) => t(roleKey[position || 'member'] || 'role_member')
  const [memberships, setMemberships] = useState<Membership[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [editing, setEditing] = useState(false)
  const [firstName, setFirstName] = useState(user?.first_name ?? '')
  const [lastName, setLastName] = useState(user?.last_name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [busy, setBusy] = useState(false)
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([])
  const [passkeyName, setPasskeyName] = useState('')
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  const [cropOpen, setCropOpen] = useState(false)
  const [source, setSource] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [cropReady, setCropReady] = useState(false)
  const [cropped, setCropped] = useState<File | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    setFirstName(user?.first_name ?? '')
    setLastName(user?.last_name ?? '')
    setPhone(user?.phone ?? '')
  }, [user?.first_name, user?.last_name, user?.phone])

  useEffect(() => {
    void fetchMemberships().then((data) => setMemberships(data.filter((m) => m.user === user?.id && m.is_active))).catch(() => undefined)
    void fetchTeams().then(setTeams).catch(() => undefined)
    void fetchPasskeys().then(setPasskeys).catch(() => undefined)
  }, [user?.id])

  useEffect(() => {
    if (!source) return
    const img = imageRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!cropReady || !img || !canvas || !ctx || !img.complete || !img.naturalWidth) return
    const side = Math.min(img.naturalWidth, img.naturalHeight) / zoom
    const sx = (img.naturalWidth - side) / 2
    const sy = (img.naturalHeight - side) / 2
    canvas.width = 512
    canvas.height = 512
    ctx.clearRect(0, 0, 512, 512)
    ctx.drawImage(img, sx, sy, side, side, 0, 0, 512, 512)
  }, [source, zoom, cropReady])

  const saveProfile = async () => {
    if (!user) return
    setBusy(true)
    try {
      await updateUser(user.id, { first_name: firstName.trim(), last_name: lastName.trim(), phone: phone.trim() })
      await refreshUser()
      setEditing(false)
      toast(t('saved'))
    } catch (e) {
      toast(e instanceof Error ? e.message : t('could_not_save_profile'))
    } finally { setBusy(false) }
  }

  const addPasskey = async () => {
    setPasskeyBusy(true)
    try {
      await registerPasskey(passkeyName.trim() || t('passkey_default_name'))
      setPasskeys(await fetchPasskeys())
      setPasskeyName('')
      toast(t('passkey_added'))
    } catch {
      toast(t('passkey_add_failed'))
    } finally { setPasskeyBusy(false) }
  }

  const deletePasskey = async (passkey: PasskeySummary) => {
    if (!window.confirm(t('remove_passkey_confirm'))) return
    setPasskeyBusy(true)
    try {
      await removePasskey(passkey.id)
      setPasskeys(await fetchPasskeys())
      toast(t('passkey_removed'))
    } catch {
      toast(t('failed_to_save'))
    } finally { setPasskeyBusy(false) }
  }

  const choosePhoto = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { toast(t('choose_image_file')); return }
    if (file.size > 12 * 1024 * 1024) { toast(t('image_too_large')); return }
    setCropReady(false)
    setSource(URL.createObjectURL(file))
    setZoom(1)
    setCropOpen(true)
  }

  const saveCrop = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) { toast(t('could_not_crop')); return }
      setCropped(new File([blob], 'profile-picture.jpg', { type: 'image/jpeg' }))
      setCropOpen(false)
      if (source) URL.revokeObjectURL(source)
      setSource(null)
    }, 'image/jpeg', 0.9)
  }

  const uploadPhoto = async () => {
    if (!user || !cropped) return
    setBusy(true)
    try {
      const body = new FormData()
      body.append('profile_picture', cropped)
      await updateUser(user.id, body)
      await refreshUser()
      setCropped(null)
      toast(t('saved'))
    } catch (e) {
      toast(e instanceof Error ? e.message : t('could_not_upload_photo'))
    } finally { setBusy(false) }
  }

  const activeTeams = memberships.map((membership) => ({ membership, team: teams.find((team) => team.id === membership.team) })).filter((entry) => entry.team)

  return <>
    <PageHeader eyebrow={`${t('people')} / ${t('my_profile')}`} title={t('my_profile')} sub={t('profile_sub')} />
    <section className="profile-hero">
      <button className="profile-photo-button" onClick={() => fileRef.current?.click()} aria-label={t('choose_profile_picture')}>
        <Avatar name={user?.full_name} initials={user?.initials} src={user?.profile_picture} />
        <span className="profile-photo-edit">＋</span>
      </button>
      <input ref={fileRef} className="visually-hidden" type="file" accept="image/*" onChange={(e) => { choosePhoto(e.target.files?.[0]); e.currentTarget.value = '' }} />
      <div className="profile-hero-info"><h1>{user?.full_name || user?.username}</h1><p>{role(user?.position)} · Orbito</p><span className="profile-badge">● {t('active_member')}</span></div>
      <div className="profile-hero-actions"><button className="btn ghost profile-light" onClick={() => setEditing(true)}>{t('edit_profile')}</button><button className="btn profile-light" onClick={() => fileRef.current?.click()}>{t('change_photo')}</button></div>
    </section>

    {cropped && <div className="profile-photo-pending"><span>{t('photo_ready')}</span><button className="btn ghost" onClick={() => setCropped(null)}>{t('cancel')}</button><button className="btn" disabled={busy} onClick={() => void uploadPhoto()}>{busy ? t('uploading') : t('save_photo')}</button></div>}

    <section className="profile-layout">
      <div className="stack">
        <article className="card">
          <div className="cardtop"><h2>{t('profile_information')}</h2><button className="btn ghost" onClick={() => { setFirstName(user?.first_name ?? ''); setLastName(user?.last_name ?? ''); setPhone(user?.phone ?? ''); setEditing((value) => !value) }}>{editing ? t('cancel') : t('edit_details')}</button></div>
          {editing ? <div className="profile-details profile-edit-form">
            <label className="field"><span>{t('first_name')}</span><input value={firstName} onChange={(e) => setFirstName(e.target.value)} /></label>
            <label className="field"><span>{t('last_name')}</span><input value={lastName} onChange={(e) => setLastName(e.target.value)} /></label>
            <div className="profile-detail"><span>{t('work_email')}</span><b>{user?.email || '—'}</b></div>
            <label className="field"><span>{t('phone')}</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 …" /></label>
            <div className="profile-edit-actions"><button className="btn" disabled={busy} onClick={() => void saveProfile()}>{busy ? t('saving') : t('save_changes')}</button></div>
          </div> : <div className="profile-details">
            <div className="profile-detail"><span>{t('work_email')}</span><b>{user?.email || '—'}</b></div>
            <div className="profile-detail"><span>{t('phone')}</span><b>{user?.phone || t('not_provided')}</b></div>
            <div className="profile-detail"><span>{t('position')}</span><b>{role(user?.position)}</b></div>
            <div className="profile-detail"><span>{t('joined_orbito')}</span><b>{user?.date_joined ? fmtDate(user.date_joined, lang) : '—'}</b></div>
            <div className="profile-detail"><span>{t('username_label')}</span><b>{user?.username || '—'}</b></div>
          </div>}
        </article>
        <article className="card">
          <div className="cardtop"><h2>{t('team_memberships')}</h2><Link className="btn ghost" to="/people">{t('view_people_teams')}</Link></div>
          <div className="profile-team-list">{activeTeams.length ? activeTeams.map(({ membership, team }) => <div className="profile-team-row" key={membership.id}><span className="profile-team-icon">{team!.name.slice(0, 1).toUpperCase()}</span><div><b>{team!.name}</b><small>{role(membership.role)} · {t('member_since')} {fmtDate(membership.joined_at, lang)}</small></div><span className="profile-membership-status">{t('active')}</span></div>) : <p className="muted profile-empty">{t('no_active_teams')}</p>}</div>
        </article>
      </div>
      <aside className="stack">
        <article className="card"><div className="cardtop"><h2>{t('account')}</h2></div><div className="profile-account-row"><Avatar name={user?.full_name} initials={user?.initials} src={user?.profile_picture} /><span><b>{user?.full_name || user?.username}</b><small>{user?.email}</small></span></div><div className="profile-detail profile-role"><span>{t('workspace_role')}</span><b>{role(user?.position)}</b></div></article>
        <article className="card">
          <div className="cardtop"><h2>{t('passkeys')}</h2></div>
          <p className="muted passkey-help">{t('passkeys_profile_help')}</p>
          <div className="passkey-add-row"><input aria-label={t('passkey_name')} placeholder={t('passkey_name')} maxLength={80} value={passkeyName} onChange={(event) => setPasskeyName(event.target.value)} /><button className="btn" disabled={passkeyBusy} onClick={() => void addPasskey()}>{passkeyBusy ? t('loading') : t('add_passkey')}</button></div>
          <div className="passkey-list">{passkeys.map((passkey) => <div className="passkey-row" key={passkey.id}><span className="passkey-row-icon">⌑</span><span><b>{passkey.name}</b><small>{t('passkey_added_on')} {fmtDate(passkey.created_at, lang)}</small></span><button className="btn ghost" disabled={passkeyBusy} onClick={() => void deletePasskey(passkey)}>{t('remove')}</button></div>)}{!passkeys.length && <p className="muted profile-empty">{t('no_passkeys')}</p>}</div>
        </article>
        <article className="card"><div className="cardtop"><h2>{t('profile_photo')}</h2></div><div className="profile-photo-help"><p>{t('upload_photo_help')}</p><button className="btn ghost" onClick={() => fileRef.current?.click()}>{t('choose_image')}</button><small>{t('file_size_help')}</small></div></article>
        <article className="card"><div className="setting"><span><b>{t('language')}</b><small className="muted">{t('language_help')}</small></span><select className="filter" aria-label={t('language')} value={lang} onChange={(e) => setLang(e.target.value as import('../lib/i18n').Lang)}><option value="en">EN · English</option><option value="fa">FA · فارسی</option><option value="fr">FR · Français</option><option value="ar">AR · العربية</option><option value="zh">中文 · 简体中文</option><option value="de">DE · Deutsch</option><option value="ja">日本語 · 日本語</option></select></div></article>
        <article className="card"><div className="setting"><span><b>{t('logout')}</b><small className="muted">{t('end_session_help')}</small></span><button className="btn danger" onClick={() => void logout()}>{t('logout')}</button></div></article>
      </aside>
    </section>

    {cropOpen && <div className="modal" role="dialog" aria-modal="true" aria-labelledby="crop-title"><div className="modalbox profile-crop-modal"><div className="cardtop"><h2 id="crop-title">{t('crop_title')}</h2></div><div className="crop-preview"><canvas ref={canvasRef} /><img ref={imageRef} src={source ?? ''} alt={t('crop_source_alt')} onLoad={() => setCropReady(true)} /></div><label className="crop-zoom">{t('zoom')} <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label><p className="muted">{t('crop_help')}</p><div className="profile-edit-actions"><button className="btn ghost" onClick={() => { if (source) URL.revokeObjectURL(source); setSource(null); setCropOpen(false) }}>{t('cancel')}</button><button className="btn" onClick={saveCrop}>{t('use_photo')}</button></div></div></div>}
  </>
}
