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

  if (meetings.length === 0) return <div className="card empty">{t('no_data')} — {t('schedule_first')}</div>

  return (
    <section className="card table">
      <div className="tr" style={{ gridTemplateColumns: '1.6fr 1fr .8fr .8fr' }}>
        <b>{t('meeting')}</b>
        <b>{t('when')}</b>
        <b>{t('organizer')}</b>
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
                {m.is_instant ? `${t('instant_meeting')} · Jitsi` : `${m.duration_minutes} ${t('minutes_short')} · Jitsi`}
              </small>
            </span>
          </span>
          <span>
            {m.scheduled_at ? `${fmtDate(m.scheduled_at, lang)} · ${fmtTime(m.scheduled_at, lang)}` : t('no_meeting_scheduled')}
          </span>
          <span className="muted">{t('you_label')}</span>
          <span style={{ display: 'flex', gap: 6 }}>
            <button className="btn" onClick={() => navigate(`/meetings/${m.id}/room`)}>
              {t('join')} ↗
            </button>
            {m.organizer === user?.id && (
              <button
                className="btn ghost"
                onClick={async () => {
                  if (window.confirm(t('cancel_meeting'))) {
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
