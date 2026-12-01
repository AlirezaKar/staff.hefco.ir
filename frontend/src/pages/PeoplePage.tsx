import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Avatar } from '../components/Avatar'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { useAuth, canManageTeams, isHigherUp } from '../features/auth/hooks/useAuth'
import { useI18n } from '../lib/i18n'
import { fmtDate } from '../lib/format'
import type { Membership, Team, User } from '../lib/types'
import {
  addMembership,
  createTeam,
  deleteTeam,
  endMembership,
  fetchMemberships,
  fetchPeople,
  fetchTeams,
  updateMembership,
  updateTeam,
} from '../features/teams/api/teamsApi'
import { createUser } from '../features/auth/api/authApi'

export default function PeoplePage() {
  const { user } = useAuth()
  const { t, lang } = useI18n()
  const toast = useToast()
  const [tab, setTab] = useState<'directory' | 'teams' | 'org'>('directory')
  const [people, setPeople] = useState<User[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [memberships, setMemberships] = useState<Membership[]>([])
  const [invite, setInvite] = useState(false)
  const [teamModal, setTeamModal] = useState(false)
  const [manageTeam, setManageTeam] = useState<Team | null>(null)

  const load = useCallback(async () => {
    const [p, tm, ms] = await Promise.all([
      fetchPeople().catch(() => []),
      fetchTeams().catch(() => []),
      fetchMemberships().catch(() => []),
    ])
    setPeople(p)
    setTeams(tm)
    setMemberships(ms)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const leaderName = (id: number | null) => people.find((p) => p.id === id)?.full_name || '—'
  const positionLabel = (pos: string) => (pos === 'ceo' ? t('role_ceo') : pos === 'hr' ? t('role_hr') : pos === 'leader' ? t('role_leader') : t('role_member'))
  const canAdmin = canManageTeams(user)
  const canManage = isHigherUp(user)

  return (
    <>
      <PageHeader
        eyebrow={t('people_operations')}
        title={t('directory')}
        sub={t('directory_sub')}
        action={
          canAdmin ? (
            <button className="btn" onClick={() => setInvite(true)}>
              <i>+</i>
              {t('invite').replace('+ ', '')}
            </button>
          ) : undefined
        }
      />
      <div className="toolbar">
        <button className={`filter ${tab === 'directory' ? 'on' : ''}`} onClick={() => setTab('directory')}>
          {t('directory_tab')}
        </button>
        <button className={`filter ${tab === 'teams' ? 'on' : ''}`} onClick={() => setTab('teams')}>
          {t('teams_memberships')}
        </button>
        <button className={`filter ${tab === 'org' ? 'on' : ''}`} onClick={() => setTab('org')}>
          {t('org_chart')}
        </button>
        {tab === 'teams' && canAdmin && (
          <button className="btn ghost" style={{ marginInlineStart: 'auto' }} onClick={() => setTeamModal(true)}>
            {t('new_team')}
          </button>
        )}
      </div>

      {tab === 'directory' && (
        <section className="card table">
          <div className="tr">
            <b>{t('person')}</b>
            <b>{t('team')}</b>
            <b>{t('position')}</b>
            <b>{t('access')}</b>
          </div>
          {people.map((p) => {
            const ms = memberships.filter((m) => m.user === p.id && m.is_active)
            return (
              <div className="tr" key={p.id}>
                <span className="person">
                  <Avatar name={p.full_name} initials={p.initials} src={p.profile_picture} />
                  {p.full_name || p.username}
                </span>
                <span>{ms.map((m) => teams.find((x) => x.id === m.team)?.name).filter(Boolean).join(', ') || '—'}</span>
                <span>{positionLabel(p.position)}</span>
                <span className="muted">{p.email || p.username}</span>
              </div>
            )
          })}
        </section>
      )}

      {tab === 'teams' && (
        <div className="stack">
          {teams.map((team) => {
            const ms = memberships.filter((m) => m.team === team.id)
            return (
              <section className="card" key={team.id}>
                <div className="cardtop">
                  <div>
                    <h2>{team.name}</h2>
                    <div className="muted" style={{ fontSize: 10.5, marginTop: 2 }}>
                      {team.description || t('no_description')} · {t('lead_label')}: {leaderName(team.lead)} · {t('active_members_count').replace('{count}', String(team.member_count))}
                    </div>
                  </div>
                  {(canAdmin || team.lead === user?.id) && (
                    <button className="btn ghost" onClick={() => setManageTeam(team)}>
                      {t('manage')}
                    </button>
                  )}
                </div>
                <div className="table">
                  <div className="tr">
                    <b>{t('member')}</b>
                    <b>{t('role_label')}</b>
                    <b>{t('joined')}</b>
                    <b>{t('status')}</b>
                  </div>
                  {ms.map((m) => (
                    <div className="tr" key={m.id}>
                      <span className="person">
                        <Avatar name={m.full_name} /> {m.full_name}
                      </span>
                      <span>{m.role}</span>
                      <span>{fmtDate(m.joined_at, lang)}</span>
                      <span className="muted">{m.is_active ? t('tenure_days').replace('{days}', String(m.duration_days)) : t('membership_ended')}</span>
                    </div>
                  ))}
                  {ms.length === 0 && <div className="empty">{t('no_memberships_yet')}</div>}
                </div>
              </section>
            )
          })}
          {teams.length === 0 && <div className="card empty">{t('no_teams_yet')}</div>}
        </div>
      )}

      {tab === 'org' && (
        <section className="card">
          <div className="cardtop">
            <h2>{t('org_chart')}</h2>
          </div>
          <div style={{ padding: '26px 20px 40px', textAlign: 'center' }}>
            {people
              .filter((p) => p.position === 'ceo')
              .map((ceo) => (
                <div key={ceo.id}>
                  <div className="ticket" style={{ display: 'inline-block', cursor: 'default' }}>
                    <b>
                      {ceo.initials} · {ceo.full_name}
                    </b>
                    <small>{t('role_ceo')}</small>
                  </div>
                  <p style={{ fontSize: 24, color: '#bdcbc5', margin: '6px 0' }}>│</p>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {people
                      .filter((p) => p.position === 'hr')
                      .map((p) => (
                        <div className="ticket" key={p.id} style={{ cursor: 'default' }}>
                          <b>
                            {p.initials} · {p.full_name}
                          </b>
                          <small>{t('role_hr')}</small>
                        </div>
                      ))}
                  </div>
                  <p style={{ fontSize: 24, color: '#bdcbc5', margin: '6px 0' }}>│</p>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {teams.map((team) => {
                      const members = memberships
                        .filter((m) => m.team === team.id && m.is_active && m.role === 'member')
                        .map((m) => people.find((p) => p.id === m.user)?.full_name || '')
                        .filter(Boolean)
                      return (
                        <div className="ticket" key={team.id} style={{ cursor: 'default', minWidth: 170 }}>
                          <b>{team.name}</b>
                          <small>{t('lead_label')} · {leaderName(team.lead)}</small>
                          <small>{members.join(', ') || t('no_members')}</small>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {invite && <InviteModal onClose={() => setInvite(false)} onSaved={() => (setInvite(false), void load())} />}
      {teamModal && <TeamModal onClose={() => setTeamModal(false)} people={people} onSaved={() => (setTeamModal(false), void load())} />}
      {manageTeam && (
        <ManageTeamModal
          team={manageTeam}
          people={people}
          memberships={memberships.filter((m) => m.team === manageTeam.id)}
          canAdmin={canAdmin}
          onClose={() => setManageTeam(null)}
          onSaved={() => (setManageTeam(null), void load())}
        />
      )}
    </>
  )
}

function InviteModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { t } = useI18n()
  const toast = useToast()
  const [form, setForm] = useState({ username: '', first_name: '', last_name: '', email: '', position: 'member', password: 'demo1234' })
  const [error, setError] = useState('')
  return (
    <Modal title={t('invite_new_person')} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await createUser(form)
            toast(t('person_invited'))
            onSaved()
          } catch (err) {
            setError(err instanceof Error ? err.message : t('action_failed'))
          }
        }}
      >
        <div className="grid2">
          <div className="field">
            <label>{t('first_name')}</label>
            <input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required />
          </div>
          <div className="field">
            <label>{t('last_name')}</label>
            <input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
          </div>
        </div>
        <div className="field">
          <label>{t('username')}</label>
          <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
        </div>
        <div className="field">
          <label>{t('email')}</label>
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div className="field">
          <label>{t('position')}</label>
          <select value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })}>
            <option value="member">{t('role_member')}</option>
            <option value="leader">{t('role_leader')}</option>
            <option value="hr">{t('role_hr')}</option>
            <option value="ceo">{t('role_ceo')}</option>
          </select>
        </div>
        <div className="field">
          <label>{t('temporary_password')}</label>
          <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </div>
        {error && <div style={{ color: '#b5342b', fontSize: 11.5 }}>{error}</div>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="btn">{t('invite_button')}</button>
        </div>
      </form>
    </Modal>
  )
}

function TeamModal({ onClose, onSaved, people }: { onClose: () => void; onSaved: () => void; people: User[] }) {
  const { t } = useI18n()
  const toast = useToast()
  const [form, setForm] = useState({ name: '', description: '', lead: 0 })
  const [error, setError] = useState('')
  return (
    <Modal title={t('create_a_team')} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await createTeam({ ...form, lead: form.lead || null })
            toast(t('team_created'))
            onSaved()
          } catch (err) {
            setError(err instanceof Error ? err.message : t('action_failed'))
          }
        }}
      >
        <div className="field">
          <label>{t('team_name')}</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </div>
        <div className="field">
          <label>{t('description')}</label>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="field">
          <label>{t('team_lead')}</label>
          <select value={form.lead} onChange={(e) => setForm({ ...form, lead: Number(e.target.value) })}>
            <option value={0}>{t('no_lead_yet')}</option>
            {people
              .filter((p) => p.position !== 'member')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
          </select>
        </div>
        {error && <div style={{ color: '#b5342b', fontSize: 11.5 }}>{error}</div>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="btn">{t('create_team')}</button>
        </div>
      </form>
    </Modal>
  )
}

function ManageTeamModal({
  team,
  people,
  memberships,
  canAdmin,
  onClose,
  onSaved,
}: {
  team: Team
  people: User[]
  memberships: Membership[]
  canAdmin: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const { user } = useAuth()
  const { t } = useI18n()
  const toast = useToast()
  const [addUser, setAddUser] = useState(0)
  const [role, setRole] = useState('member')
  const [lead, setLead] = useState(team.lead ?? 0)

  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn()
      toast(msg)
      onSaved()
    } catch (err) {
      toast(err instanceof Error ? err.message : t('action_failed'))
    }
  }

  return (
    <Modal title={`${t('manage')} · ${team.name}`} onClose={onClose}>
      <div className="field">
        <label>{t('team_lead')}</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <select value={lead} onChange={(e) => setLead(Number(e.target.value))}>
            <option value={0}>{t('no_lead')}</option>
            {people
              .filter((p) => p.position !== 'member')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
          </select>
          <button className="btn ghost" onClick={() => void run(() => updateTeam(team.id, { lead: lead || null }), t('lead_updated'))}>
            {t('save')}
          </button>
        </div>
      </div>
      <div className="field">
        <label>{t('add_member')}</label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select value={addUser} onChange={(e) => setAddUser(Number(e.target.value))} style={{ flex: 1, minWidth: 140 }}>
            <option value={0}>{t('select_person')}</option>
            {people
              .filter((p) => !memberships.some((m) => m.user === p.id && m.is_active))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
          </select>
          <select value={role} onChange={(e) => setRole(e.target.value)} style={{ width: 130 }}>
            <option value="member">{t('role_member')}</option>
            <option value="leader">{t('role_leader')}</option>
            <option value="hr">{t('role_hr')}</option>
          </select>
          <button
            className="btn"
            disabled={!addUser}
            onClick={() => addUser && void run(() => addMembership({ user: addUser, team: team.id, role }), t('member_added'))}
          >
            {t('add')}
          </button>
        </div>
      </div>
      <div className="table" style={{ marginTop: 8 }}>
        {memberships.map((m) => (
          <div className="tr" key={m.id} style={{ gridTemplateColumns: '1.4fr .8fr .8fr' }}>
            <span className="person">
              <Avatar name={m.full_name} /> {m.full_name}
            </span>
            <select
              className="filter"
              value={m.role}
              onChange={(e) => void run(() => updateMembership(m.id, { role: e.target.value }), t('role_updated'))}
              disabled={!canAdmin && team.lead !== user?.id}
            >
              <option value="member">{t('role_member')}</option>
              <option value="leader">{t('role_leader')}</option>
              <option value="hr">{t('role_hr')}</option>
            </select>
            {m.is_active ? (
              <button className="link" onClick={() => void run(() => endMembership(m.id), t('membership_ended_toast'))}>
                {t('end_membership')}
              </button>
            ) : (
              <span className="muted">{t('membership_ended')}</span>
            )}
          </div>
        ))}
      </div>
      {canAdmin && (
        <div className="actions" style={{ justifyContent: 'space-between' }}>
          <button
            className="btn danger"
            onClick={() => {
              if (window.confirm(t('delete_team_confirm').replace('{name}', team.name))) void run(() => deleteTeam(team.id), t('team_deleted'))
            }}
          >
            {t('delete_team')}
          </button>
          <button className="btn ghost" onClick={onClose}>
            {t('close')}
          </button>
        </div>
      )}
    </Modal>
  )
}
