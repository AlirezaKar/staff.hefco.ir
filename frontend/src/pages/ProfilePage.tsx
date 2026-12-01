import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { Avatar } from '../components/Avatar'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useI18n } from '../lib/i18n'
import { updateUser } from '../features/auth/api/authApi'
import { fetchMemberships, fetchTeams } from '../features/teams/api/teamsApi'
import { useToast } from '../components/Toast'
import type { Membership, Team } from '../lib/types'

const ROLE: Record<string, string> = { ceo: 'Chief Executive', hr: 'People Operations', leader: 'Team Leader', member: 'Team Member' }

export default function ProfilePage() {
  const { user, refreshUser, logout } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const [memberships, setMemberships] = useState<Membership[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [editing, setEditing] = useState(false)
  const [firstName, setFirstName] = useState(user?.first_name ?? '')
  const [lastName, setLastName] = useState(user?.last_name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [busy, setBusy] = useState(false)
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
      toast('Profile saved')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save profile')
    } finally { setBusy(false) }
  }

  const choosePhoto = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) { toast('Choose an image file'); return }
    if (file.size > 12 * 1024 * 1024) { toast('Image must be smaller than 12 MB'); return }
    setCropReady(false)
    setSource(URL.createObjectURL(file))
    setZoom(1)
    setCropOpen(true)
  }

  const saveCrop = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) { toast('Could not crop this image'); return }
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
      toast('Profile picture updated')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not upload photo')
    } finally { setBusy(false) }
  }

  const activeTeams = memberships.map((membership) => ({ membership, team: teams.find((team) => team.id === membership.team) })).filter((entry) => entry.team)

  return <>
    <PageHeader eyebrow="People & teams / My profile" title="My profile" sub="Your details, team memberships and account activity." />
    <section className="profile-hero">
      <button className="profile-photo-button" onClick={() => fileRef.current?.click()} aria-label="Choose profile picture">
        <Avatar name={user?.full_name} initials={user?.initials} src={user?.profile_picture} />
        <span className="profile-photo-edit">＋</span>
      </button>
      <input ref={fileRef} className="visually-hidden" type="file" accept="image/*" onChange={(e) => { choosePhoto(e.target.files?.[0]); e.currentTarget.value = '' }} />
      <div className="profile-hero-info"><h1>{user?.full_name || user?.username}</h1><p>{ROLE[user?.position || 'member']} · Orbito</p><span className="profile-badge">● Active team member</span></div>
      <div className="profile-hero-actions"><button className="btn ghost profile-light" onClick={() => setEditing(true)}>Edit profile</button><button className="btn profile-light" onClick={() => fileRef.current?.click()}>Change photo</button></div>
    </section>

    {cropped && <div className="profile-photo-pending"><span>Profile picture is ready to upload.</span><button className="btn ghost" onClick={() => setCropped(null)}>Cancel</button><button className="btn" disabled={busy} onClick={() => void uploadPhoto()}>{busy ? 'Uploading…' : 'Save photo'}</button></div>}

    <section className="profile-layout">
      <div className="stack">
        <article className="card">
          <div className="cardtop"><h2>Profile information</h2><button className="btn ghost" onClick={() => { setFirstName(user?.first_name ?? ''); setLastName(user?.last_name ?? ''); setPhone(user?.phone ?? ''); setEditing((value) => !value) }}>{editing ? 'Cancel' : 'Edit details'}</button></div>
          {editing ? <div className="profile-details profile-edit-form">
            <label className="field"><span>First name</span><input value={firstName} onChange={(e) => setFirstName(e.target.value)} /></label>
            <label className="field"><span>Last name</span><input value={lastName} onChange={(e) => setLastName(e.target.value)} /></label>
            <div className="profile-detail"><span>Work email</span><b>{user?.email || '—'}</b></div>
            <label className="field"><span>Phone</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 …" /></label>
            <div className="profile-edit-actions"><button className="btn" disabled={busy} onClick={() => void saveProfile()}>{busy ? 'Saving…' : 'Save changes'}</button></div>
          </div> : <div className="profile-details">
            <div className="profile-detail"><span>Work email</span><b>{user?.email || '—'}</b></div>
            <div className="profile-detail"><span>Phone</span><b>{user?.phone || 'Not provided'}</b></div>
            <div className="profile-detail"><span>Position</span><b>{ROLE[user?.position || 'member']}</b></div>
            <div className="profile-detail"><span>Joined Orbito</span><b>{user?.date_joined ? new Date(user.date_joined).toLocaleDateString() : '—'}</b></div>
            <div className="profile-detail"><span>Username</span><b>{user?.username || '—'}</b></div>
          </div>}
        </article>
        <article className="card">
          <div className="cardtop"><h2>Team memberships</h2><Link className="btn ghost" to="/people">View people & teams</Link></div>
          <div className="profile-team-list">{activeTeams.length ? activeTeams.map(({ membership, team }) => <div className="profile-team-row" key={membership.id}><span className="profile-team-icon">{team!.name.slice(0, 1).toUpperCase()}</span><div><b>{team!.name}</b><small>{membership.role} · Member since {new Date(membership.joined_at).toLocaleDateString()}</small></div><span className="profile-membership-status">Active</span></div>) : <p className="muted profile-empty">No active team memberships found.</p>}</div>
        </article>
      </div>
      <aside className="stack">
        <article className="card"><div className="cardtop"><h2>Account</h2></div><div className="profile-account-row"><Avatar name={user?.full_name} initials={user?.initials} src={user?.profile_picture} /><span><b>{user?.full_name || user?.username}</b><small>{user?.email}</small></span></div><div className="profile-detail profile-role"><span>Workspace role</span><b>{ROLE[user?.position || 'member']}</b></div></article>
        <article className="card"><div className="cardtop"><h2>Profile photo</h2></div><div className="profile-photo-help"><p>Upload a square profile photo. You can crop and zoom before saving.</p><button className="btn ghost" onClick={() => fileRef.current?.click()}>Choose image</button><small>JPG, PNG, GIF or WebP · up to 12 MB</small></div></article>
        <article className="card"><div className="setting"><span><b>Account preferences</b><small className="muted">Language, appearance and notifications.</small></span><Link className="btn ghost" to="/settings">Settings</Link></div></article>
        <article className="card"><div className="setting"><span><b>{t('logout')}</b><small className="muted">End your current session on this device.</small></span><button className="btn danger" onClick={() => void logout()}>{t('logout')}</button></div></article>
      </aside>
    </section>

    {cropOpen && <div className="modal" role="dialog" aria-modal="true" aria-labelledby="crop-title"><div className="modalbox profile-crop-modal"><div className="cardtop"><h2 id="crop-title">Crop profile picture</h2></div><div className="crop-preview"><canvas ref={canvasRef} /><img ref={imageRef} src={source ?? ''} alt="Photo crop source" onLoad={() => setCropReady(true)} /></div><label className="crop-zoom">Zoom <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label><p className="muted">Drag not required: the crop is centered. Adjust zoom to frame your photo.</p><div className="profile-edit-actions"><button className="btn ghost" onClick={() => { if (source) URL.revokeObjectURL(source); setSource(null); setCropOpen(false) }}>Cancel</button><button className="btn" onClick={saveCrop}>Use this photo</button></div></div></div>}
  </>
}
