import { useNavigate } from 'react-router-dom'
import type { Meeting } from '../../../lib/types'
import { fmtDate, fmtTime } from '../../../lib/format'
import { useI18n } from '../../../lib/i18n'
import { useAuth } from '../../auth/hooks/useAuth'
import { deleteMeeting } from '../api/meetingsApi'
import { Avatar } from '../../../components/Avatar'

export function MeetingList({ meetings, onChanged }: { meetings: Meeting[]; onChanged: () => void }) {
  const navigate = useNavigate()
  const { t, lang } = useI18n()
  const { user } = useAuth()

  if (meetings.length === 0) return <div className="card empty">{t('no_data')} — schedule the first one.</div>

  return (
    <section className="card table">
      <div className="tr" style={{ gridTemplateColumns: '1.6fr 1fr .8fr .8fr' }}>
        <b>Meeting</b>
        <b>When</b>
        <b>Organizer</b>
        <b />
      </div>
      {meetings.map((m) => (
        <div className="tr" key={m.id} style={{ gridTemplateColumns: '1.6fr 1fr .8fr .8fr' }}>
          <span className="person">
            <span className="av" style={{ background: m.is_instant ? '#d8ef4c' : undefined }}>
              ▣
            </span>
            <span>
              {m.title}
              <small className="muted" style={{ display: 'block', fontWeight: 500 }}>
                {m.is_instant ? 'Instant · Jitsi' : `${m.duration_minutes} min · Jitsi`}
              </small>
            </span>
          </span>
          <span>
            {m.scheduled_at ? `${fmtDate(m.scheduled_at, lang)} · ${fmtTime(m.scheduled_at, lang)}` : 'Anytime'}
          </span>
          <span className="muted">You</span>
          <span style={{ display: 'flex', gap: 6 }}>
            <button className="btn" onClick={() => navigate(`/meetings/${m.id}/room`)}>
              {t('join')} ↗
            </button>
            {m.organizer === user?.id && (
              <button
                className="btn ghost"
                onClick={async () => {
                  if (window.confirm('Cancel this meeting?')) {
                    await deleteMeeting(m.id)
                    onChanged()
                  }
                }}
              >
                ✕
              </button>
            )}
          </span>
        </div>
      ))}
    </section>
  )
}
