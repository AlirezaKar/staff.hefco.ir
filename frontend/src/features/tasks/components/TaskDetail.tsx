import { useEffect, useState } from 'react'
import type { Task, TaskEvent, User } from '../../../lib/types'
import { useAuth } from '../../auth/hooks/useAuth'
import { fmtDate, fmtRelative } from '../../../lib/format'
import { StatusPill } from '../../../components/StatusPill'
import { useToast } from '../../../components/Toast'
import { useI18n } from '../../../lib/i18n'
import {
  approveTask,
  deleteTask,
  fetchTaskEvents,
  rejectTask,
  resubmitTask,
  saveTaskReport,
  setTaskStatus,
} from '../api/tasksApi'
import { TaskFormModal } from './TaskFormModal'

const LEADER_ONLY: Task['status'][] = ['on_hold', 'canceled']

const STATUS_OPTIONS: { value: Task['status']; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'canceled', label: 'Canceled' },
  { value: 'completed', label: 'Completed' },
]

export function TaskDetail({
  task,
  teamLeadId,
  people,
  onChanged,
  onDeleted,
}: {
  task: Task
  teamLeadId?: number | null
  people: User[]
  onChanged: () => void
  onDeleted: () => void
}) {
  const { user } = useAuth()
  const { t, lang } = useI18n()
  const toast = useToast()
  const [events, setEvents] = useState<TaskEvent[]>([])
  const [reason, setReason] = useState('')
  const [report, setReport] = useState(task.report_text)
  const [editing, setEditing] = useState(false)

  const loadEvents = () => void fetchTaskEvents(task.id).then(setEvents).catch(() => undefined)

  useEffect(() => {
    loadEvents()
    setReport(task.report_text)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id, task.version])

  const isCreator = task.creator === user?.id
  const isLead = user?.position === 'ceo' || user?.is_superuser || (teamLeadId != null && teamLeadId === user?.id) || user?.position === 'leader'
  const canReview = task.status === 'pending_approval' && !task.is_draft && (isLead || teamLeadId === user?.id)
  const canDelete = user?.position === 'ceo' || user?.position === 'leader' || user?.is_superuser
  const canReport = user?.position === 'leader' || user?.position === 'ceo' || user?.position === 'hr' || task.assignees.includes(user?.id ?? 0)

  const act = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn()
      toast(msg)
      loadEvents()
      onChanged()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Action failed')
    }
  }

  return (
    <div className="card" style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div>
          <div className="eyebrow">{task.team_name}</div>
          <h2 style={{ fontSize: 18, margin: '5px 0 6px' }}>{task.title}</h2>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <StatusPill status={task.status} />
            {task.is_draft && <span className="badge">Draft</span>}
            <span className="pill muted">v{task.version}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(isCreator || isLead) && !task.is_draft && (
            <button className="btn ghost" onClick={() => setEditing(true)}>
              {t('edit')}
            </button>
          )}
          {canDelete && (
            <button
              className="btn danger"
              onClick={() => {
                if (window.confirm('Delete this task permanently?')) void act(() => deleteTask(task.id), 'Task deleted'), onDeleted()
              }}
            >
              {t('delete')}
            </button>
          )}
        </div>
      </div>

      {task.is_draft && (
        <div className="card" style={{ background: '#fff1dc', border: '1px solid #f0d9b5', padding: 12, marginTop: 14, color: '#7a4d13' }}>
          <b style={{ fontSize: 11.5 }}>{t('draft_badge')}</b>
          {task.rejection_reason && (
            <div style={{ fontSize: 11, marginTop: 3 }}>
              {t('rejected_reason')}: {task.rejection_reason}
            </div>
          )}
          {isCreator && (
            <button className="btn" style={{ marginTop: 9 }} onClick={() => void act(() => resubmitTask(task.id), 'Resubmitted for approval')}>
              {t('resubmit')}
            </button>
          )}
        </div>
      )}

      {canReview && (
        <div className="card" style={{ background: 'var(--soft)', border: 0, padding: 12, marginTop: 14 }}>
          <b style={{ fontSize: 11.5 }}>This task is waiting for your review</b>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <button className="btn green" onClick={() => void act(() => approveTask(task.id), 'Task approved')}>
              {t('approve')}
            </button>
            <input
              className="search"
              style={{ minWidth: 170, flex: 1 }}
              placeholder="Rejection note (optional)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <button className="btn danger" onClick={() => void act(() => rejectTask(task.id, reason), 'Returned as draft')}>
              {t('reject')}
            </button>
          </div>
        </div>
      )}

      {task.status === 'active' && (isCreator || isLead) && (
        <div style={{ display: 'flex', gap: 6, marginTop: 14, flexWrap: 'wrap' }}>
          {STATUS_OPTIONS.filter((s) => s.value !== task.status)
            .filter((s) => isLead || !LEADER_ONLY.includes(s.value))
            .map((s) => (
              <button key={s.value} className="filter" onClick={() => void act(() => setTaskStatus(task.id, s.value), `Moved to ${s.label}`)}>
                → {s.label}
              </button>
            ))}
        </div>
      )}
      {(task.status === 'on_hold' || task.status === 'canceled') && (isCreator || isLead) && (
        <div style={{ display: 'flex', gap: 6, marginTop: 14 }}>
          <button className="filter" onClick={() => void act(() => setTaskStatus(task.id, 'active'), 'Task reactivated')}>
            → Reactivate
          </button>
        </div>
      )}

      <dl className="kv" style={{ marginTop: 16 }}>
        <dt>{t('description')}</dt>
        <dd style={{ fontWeight: 500 }}>{task.description || (task._redacted ? '— hidden —' : '—')}</dd>
        <dt>{t('assignees')}</dt>
        <dd>{task.assignee_names.length ? task.assignee_names.join(', ') : '—'}</dd>
        <dt>{t('deadline')}</dt>
        <dd>{fmtDate(task.deadline, lang)}</dd>
        <dt>{t('team')}</dt>
        <dd>{task.team_name}</dd>
        <dt>Creator</dt>
        <dd>{task.creator_name || '—'}</dd>
        <dt>Opened</dt>
        <dd>{fmtDate(task.opened_at, lang)}</dd>
        <dt>{t('attach')}</dt>
        <dd>{task.attachments ? <a href={task.attachments}>Open file</a> : '—'}</dd>
      </dl>

      <div className="cardtop" style={{ padding: '16px 0 8px' }}>
        <h2>{t('report')}</h2>
      </div>
      {canReport ? (
        <>
          <textarea
            className="field"
            style={{ width: '100%', minHeight: 80, border: '1px solid var(--line)', borderRadius: 8, padding: 10, font: 'inherit', background: 'var(--card)', color: 'var(--ink)' }}
            value={report}
            onChange={(e) => setReport(e.target.value)}
            placeholder="Summarise outcome, blockers and learnings…"
          />
          <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => void act(() => saveTaskReport(task.id, report), 'Report saved')}>
            Save report
          </button>
        </>
      ) : (
        <div className="muted" style={{ fontSize: 11 }}>
          {task.report_text || 'No report yet — visible to leaders once written.'}
        </div>
      )}

      <div className="cardtop" style={{ padding: '18px 0 6px' }}>
        <h2>{t('comments')}</h2>
        <span className="muted">immutable · {events.length}</span>
      </div>
      <div className="timeline">
        {events.length === 0 && <div className="muted" style={{ fontSize: 11 }}>No events</div>}
        {events.map((ev) => (
          <div className="tl-item" key={ev.id}>
            <span className="tl-dot" />
            <div>
              <b>{ev.actor_name}</b> {ev.change_type.replace('_', ' ')} · v{ev.version}
              <div className="muted" style={{ fontSize: 9.5 }}>
                {fmtRelative(ev.created_at, lang)}
                {ev.changes && Object.keys(ev.changes).length > 0 && ` · ${JSON.stringify(ev.changes)}`}
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing && <TaskFormModal task={task} onClose={() => setEditing(false)} onSaved={() => (setEditing(false), onChanged())} />}
    </div>
  )
}
