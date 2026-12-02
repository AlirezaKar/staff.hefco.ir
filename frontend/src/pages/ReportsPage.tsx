import { useEffect, useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../lib/i18n'
import { fetchAnalytics, fetchCompletedTasks } from '../features/reports/api/reportsApi'
import { fmtDate } from '../lib/format'
import type { Analytics, Task } from '../lib/types'

export default function ReportsPage() {
  const { t, lang } = useI18n()
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [completed, setCompleted] = useState<Task[]>([])

  useEffect(() => {
    void fetchAnalytics().then(setAnalytics).catch(() => undefined)
    void fetchCompletedTasks().then(setCompleted).catch(() => undefined)
  }, [])

  const max = Math.max(1, ...(analytics?.completion_trend.map((x) => x.completed) ?? [1]))
  const maxTeam = Math.max(1, ...(analytics?.workload_by_team.map((x) => x.tasks) ?? [1]))

  return (
    <>
      <PageHeader eyebrow="Analytics" title={t('reports')} sub={t('reports_sub')} />
      <section className="grid4">
        <div className="card metric hero">
          <label>{t('completion_rate')}</label>
          <strong>{analytics?.completion_rate ?? '—'}%</strong>
          <span className="up">
            {analytics?.completed_tasks} / {analytics?.total_tasks} {t('tasks_suffix')}
          </span>
        </div>
        <div className="card metric">
          <label>{t('pending')}</label>
          <strong>{analytics?.pending_approvals ?? '—'}</strong>
          <span className="up">{t('awaiting_leader_review')}</span>
        </div>
        <div className="card metric">
          <label>{t('in_progress')}</label>
          <strong>{analytics?.active_tasks ?? '—'}</strong>
          <span className="up">{t('across_all_teams')}</span>
        </div>
        <div className="card metric">
          <label>{t('reports_done')}</label>
          <strong>{completed.length}</strong>
          <span className="up">{t('completion_reports')}</span>
        </div>
      </section>
      <section className="columns">
        <div className="card">
          <div className="cardtop">
            <h2>{t('trend')}</h2>
            <span className="muted">{t('last_six_months')}</span>
          </div>
          <div className="chart">
            {(analytics?.completion_trend.length ? analytics.completion_trend : [{ month: '—', completed: 0 }]).map((x) => (
              <div className="bar-wrap" key={x.month}>
                <div className="bar" style={{ height: `${(x.completed / max) * 100}%` }} title={`${x.completed} ${t('reports_done').toLowerCase()}`} />
                <small>{x.month.slice(5)}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="cardtop">
            <h2>{t('workload')}</h2>
          </div>
          <div className="activity">
            {(analytics?.workload_by_team ?? []).map((x) => (
              <div className="event" key={x.team}>
                {x.team}
                <b style={{ float: 'inline-end' }}>
                  {x.tasks} {t('tasks_suffix')} · {Math.round((x.completed / Math.max(1, x.tasks)) * 100)}%
                </b>
                <div style={{ height: 5, background: 'var(--soft)', borderRadius: 4, marginTop: 6 }}>
                  <div style={{ height: 5, width: `${(x.tasks / maxTeam) * 100}%`, background: 'var(--g)', borderRadius: 4 }} />
                </div>
              </div>
            ))}
            {!analytics?.workload_by_team.length && <div className="empty">{t('no_data')}</div>}
          </div>
        </div>
      </section>
      <div style={{ height: 18 }} />
      <section className="card">
        <div className="cardtop">
          <h2>{t('per_task_reports')}</h2>
          <span className="muted">{completed.length}</span>
        </div>
        <div className="table">
          <div className="tr">
            <b>{t('title')}</b>
            <b>{t('team')}</b>
            <b>{t('closed')}</b>
            <b>{t('working_days')}</b>
          </div>
          {completed.map((task) => (
            <div className="tr" key={task.id}>
              <span className="person">{task.title}</span>
              <span>{task.team_name}</span>
              <span>{fmtDate(task.updated_at, lang)}</span>
              <span className="muted">{task.working_days} {t('working_days')}</span>
            </div>
          ))}
          {completed.length === 0 && <div className="empty">{t('no_completed_tasks')}</div>}
        </div>
      </section>
    </>
  )
}
