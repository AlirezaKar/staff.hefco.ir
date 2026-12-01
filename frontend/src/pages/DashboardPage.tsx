import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { StatusPill } from '../components/StatusPill'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useTasks } from '../features/tasks/hooks/useTasks'
import { fetchAnalytics } from '../features/tasks/api/tasksApi'
import { fetchMeetings } from '../features/meetings/api/meetingsApi'
import { fetchPeople } from '../features/teams/api/teamsApi'
import { useI18n } from '../lib/i18n'
import { fmtDate, fmtTime, fmtRelative } from '../lib/format'
import type { Analytics, Meeting, Task, User } from '../lib/types'
import { TaskFormModal } from '../features/tasks/components/TaskFormModal'

export default function DashboardPage() {
  const { user } = useAuth()
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const { tasks, reload } = useTasks()
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [people, setPeople] = useState<User[]>([])
  const [showForm, setShowForm] = useState(false)

  useEffect(() => {
    void fetchAnalytics().then(setAnalytics).catch(() => undefined)
    void fetchMeetings().then(setMeetings).catch(() => undefined)
    void fetchPeople().then(setPeople).catch(() => undefined)
  }, [])

  const mine = tasks.filter((x) => x.assignees.includes(user?.id ?? 0) || x.creator === user?.id)
  const priority = [...mine].sort((a, b) => (a.status === 'pending_approval' ? -1 : 1) - (b.status === 'pending_approval' ? -1 : 1)).slice(0, 5)
  const upcoming = meetings
    .filter((m) => m.scheduled_at && new Date(m.scheduled_at).getTime() > Date.now() - 30 * 60000)
    .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime())[0]
  const pending = tasks.filter((x) => x.status === 'pending_approval' && !x.is_draft).length
  const activity: Task[] = [...tasks].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 4)

  return (
    <>
      <PageHeader
        eyebrow={new Date().toLocaleDateString(lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : lang === 'de' ? 'de-DE' : lang === 'ja' ? 'ja-JP' : lang === 'zh' ? 'zh-CN' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        title={`${t('greeting')}, ${user?.first_name || user?.username} ✦`}
        sub={t('pulse')}
        action={
          <button className="btn" onClick={() => setShowForm(true)}>
            <i>+</i>
            {t('create_task').replace('+ ', '')}
          </button>
        }
      />
      <section className="grid4">
        <div className="card metric hero">
          <label>{t('org_health')}</label>
          <strong>{analytics ? `${analytics.completion_rate}%` : '—'}</strong>
          <span className="up">↑ {analytics?.completed_tasks ?? 0} / {analytics?.total_tasks ?? 0} {t('tasks_suffix')}</span>
        </div>
        <div className="card metric">
          <label>{t('active_people')}</label>
          <strong>{people.length}</strong>
          <span className="up">{people.filter((p) => p.position === 'leader').length} {t('team_leaders_suffix')}</span>
        </div>
        <div className="card metric">
          <label>{t('in_progress')}</label>
          <strong>{analytics?.active_tasks ?? tasks.filter((x) => x.status === 'active').length}</strong>
          <span className="up">{pending} {t('need_attention_suffix')}</span>
        </div>
        <div className="card metric">
          <label>{t('pending')}</label>
          <strong>{String(pending).padStart(2, '0')}</strong>
          <span className="up">{t('review_requests')}</span>
        </div>
      </section>
      <section className="columns">
        <div className="card">
          <div className="cardtop">
            <h2>{t('priority')}</h2>
            <Link className="link" to="/tasks">
              {t('view_all')}
            </Link>
          </div>
          {priority.length === 0 && <div className="empty">{t('no_data')}</div>}
          {priority.map((task) => (
            <div className="row" key={task.id} onClick={() => navigate(`/tasks/${task.id}`)} style={{ cursor: 'pointer' }}>
              <span className="check">{task.status === 'completed' ? '✓' : ''}</span>
              <span>
                <b>{task.title}</b>
                <small>
                  {task.team_name} · updated {fmtRelative(task.updated_at, lang)}
                </small>
              </span>
              <span className="due muted">{fmtDate(task.deadline, lang)}</span>
              <StatusPill status={task.status} />
            </div>
          ))}
        </div>
        <div className="stack">
          <div className="card meeting">
            <div className="cardtop">
              <h2>{t('up_next')}</h2>
            </div>
            {upcoming ? (
              <div style={{ padding: '0 19px' }}>
                <strong>{fmtTime(upcoming.scheduled_at, lang)}</strong>
                <h3>{upcoming.title}</h3>
                <p>
                  {upcoming.duration_minutes} {t('minutes_short')} · Jitsi
                </p>
                <button className="btn" onClick={() => navigate(`/meetings/${upcoming.id}/room`)}>
                  {t('join')} ↗
                </button>
              </div>
            ) : (
              <div style={{ padding: '0 19px 8px' }}>
                <p>{t('no_meeting_scheduled')}</p>
                <Link className="btn lime" to="/meetings">
                  {t('schedule').replace('+ ', '')}
                </Link>
              </div>
            )}
          </div>
          <div className="card">
            <div className="cardtop">
              <h2>{t('activity')}</h2>
            </div>
            <div className="activity">
              {activity.map((task) => (
                <div className="event" key={task.id}>
                  <b>{task.creator_name || t('someone')}</b> {task.status === 'pending_approval' ? t('submitted_for_review') : <>{t('updated_task')} {task.title}</>}.
                  <div className="muted" style={{ fontSize: 9.5 }}>
                    {fmtRelative(task.updated_at, lang)}
                  </div>
                </div>
              ))}
              {activity.length === 0 && <div className="empty">{t('no_data')}</div>}
            </div>
          </div>
        </div>
      </section>
      {showForm && (
        <TaskFormModal
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false)
            void reload()
          }}
        />
      )}
    </>
  )
}
