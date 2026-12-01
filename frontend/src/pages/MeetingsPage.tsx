import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { useI18n } from '../lib/i18n'
import { fetchMeetings, createMeeting } from '../features/meetings/api/meetingsApi'
import { MeetingList } from '../features/meetings/components/MeetingList'
import { fetchTeams, fetchPeople } from '../features/teams/api/teamsApi'
import type { Meeting, Team, User } from '../lib/types'

export default function MeetingsPage() {
  const { t } = useI18n()
  const toast = useToast()
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [people, setPeople] = useState<User[]>([])
  const [showForm, setShowForm] = useState(false)
  const [tab, setTab] = useState<'upcoming' | 'instant'>('upcoming')
  const [joinId, setJoinId] = useState<number | null>(null)

  const load = useCallback(async () => {
    const [m, tm, p] = await Promise.all([fetchMeetings().catch(() => []), fetchTeams().catch(() => []), fetchPeople().catch(() => [])])
    setMeetings(m)
    setTeams(tm)
    setPeople(p)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const list = meetings.filter((m) => (tab === 'instant' ? m.is_instant : !m.is_instant))

  const startInstant = async () => {
    try {
      const meeting = await createMeeting({ title: `${t('instant_sync_title')} · ${new Date().toLocaleTimeString()}`, is_instant: true, duration_minutes: 30 })
      toast(t('instant_started'))
      await load()
      setJoinId(meeting.id)
    } catch (e) {
      toast(e instanceof Error ? e.message : t('action_failed'))
    }
  }

  return (
    <>
      <PageHeader
        eyebrow={t('people')}
        title={t('meetings')}
        sub={t('meetings_sub')}
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn ghost" onClick={startInstant}>
              {t('instant')}
            </button>
            <button className="btn" onClick={() => setShowForm(true)}>
              <i>+</i>
              {t('schedule').replace('+ ', '')}
            </button>
          </div>
        }
      />
      <div className="toolbar">
        <button className={`filter ${tab === 'upcoming' ? 'on' : ''}`} onClick={() => setTab('upcoming')}>
          {t('scheduled')}
        </button>
        <button className={`filter ${tab === 'instant' ? 'on' : ''}`} onClick={() => setTab('instant')}>
          {t('instant')}
        </button>
      </div>
      <MeetingList meetings={list} onChanged={() => void load()} />
      {joinId && <JoinModal meetingId={joinId} onClose={() => setJoinId(null)} />}
      {showForm && <MeetingForm teams={teams} people={people} onClose={() => setShowForm(false)} onSaved={() => (setShowForm(false), void load())} />}
    </>
  )
}

function MeetingForm({
  teams,
  people,
  onClose,
  onSaved,
}: {
  teams: Team[]
  people: User[]
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const { t } = useI18n()
  const [title, setTitle] = useState('')
  const [team, setTeam] = useState<number>(teams[0]?.id ?? 0)
  const [when, setWhen] = useState('')
  const [duration, setDuration] = useState(30)
  const [invitees, setInvitees] = useState<number[]>([])
  const [error, setError] = useState('')

  return (
    <Modal title={t('schedule').replace('+ ', '')} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await createMeeting({
              title,
              team: team || null,
              scheduled_at: when ? new Date(when).toISOString() : null,
              duration_minutes: duration,
              invitees,
            })
            toast(t('meeting_scheduled'))
            onSaved()
          } catch (err) {
            setError(err instanceof Error ? err.message : t('action_failed'))
          }
        }}
      >
        <div className="field">
          <label>{t('title')}</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder={t('meeting_title_placeholder')} />
        </div>
        <div className="grid2">
          <div className="field">
            <label>{t('team')}</label>
            <select value={team} onChange={(e) => setTeam(Number(e.target.value))}>
              <option value={0}>{t('no_team')}</option>
              {teams.map((tm) => (
                <option key={tm.id} value={tm.id}>
                  {tm.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>{t('duration')}</label>
            <input type="number" min={5} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
          </div>
        </div>
        <div className="field">
          <label>{t('date_time')}</label>
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required />
        </div>
        <div className="field">
          <label>{t('invitees')}</label>
          <div className="chips">
            {people.map((p) => (
              <button
                type="button"
                key={p.id}
                className={`chip ${invitees.includes(p.id) ? 'on' : ''}`}
                onClick={() => setInvitees((cur) => (cur.includes(p.id) ? cur.filter((x) => x !== p.id) : [...cur, p.id]))}
              >
                {p.full_name}
              </button>
            ))}
          </div>
        </div>
        {error && <div style={{ color: '#b5342b', fontSize: 11.5 }}>{error}</div>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            {t('cancel')}
          </button>
          <button className="btn">{t('schedule').replace('+ ', '')}</button>
        </div>
      </form>
    </Modal>
  )
}

function JoinModal({ meetingId, onClose }: { meetingId: number; onClose: () => void }) {
  const { t } = useI18n()
  const [info, setInfo] = useState<{ url: string; room: string } | null>(null)
  useEffect(() => {
    import('../features/meetings/api/meetingsApi').then(({ joinMeeting }) =>
      joinMeeting(meetingId).then(setInfo).catch(() => undefined),
    )
  }, [meetingId])
  return (
    <Modal title={t('join')} onClose={onClose}>
      <p className="muted" style={{ marginTop: 0 }}>
        {info ? t('jitsi_room_ready').replace('{room}', info.room) : t('loading')}
      </p>
      <div className="actions">
        <button className="btn ghost" onClick={onClose}>
          {t('cancel')}
        </button>
        <a className="btn lime" href={info?.url || '#'} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
          {t('join_now')} ↗
        </a>
      </div>
    </Modal>
  )
}
