import { useEffect, useState } from 'react'
import type { Task, TaskEvent, User } from '../../../lib/types'
import { useAuth } from '../../auth/hooks/useAuth'
import { fmtDate, fmtRelative } from '../../../lib/format'
import { StatusPill } from '../../../components/StatusPill'
import { useToast } from '../../../components/Toast'
import { useI18n, type DictKey } from '../../../lib/i18n'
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

const STATUS_OPTIONS: { value: Task['status']; label: DictKey }[] = [
  { value: 'active', label: 'status_active' },
  { value: 'on_hold', label: 'on_hold' },
  { value: 'canceled', label: 'canceled' },
  { value: 'completed', label: 'status_completed' },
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
      toast(e instanceof Error ? e.message : t('action_failed'))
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
            {task.is_draft && <span className="badge">{t('unpublished')}</span>}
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
                if (window.confirm(t('delete_task_confirm'))) void act(() => deleteTask(task.id), t('task_deleted')), onDeleted()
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
            <button className="btn" style={{ marginTop: 9 }} onClick={() => void act(() => resubmitTask(task.id), t('resubmitted'))}>
              {t('resubmit')}
            </button>
          )}
        </div>
      )}

      {canReview && (
        <div className="card" style={{ background: 'var(--soft)', border: 0, padding: 12, marginTop: 14 }}>
          <b style={{ fontSize: 11.5 }}>{t('waiting_for_review')}</b>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <button className="btn green" onClick={() => void act(() => approveTask(task.id), t('task_approved'))}>
              {t('approve')}
            </button>
            <input
              className="search"
              style={{ minWidth: 170, flex: 1 }}
              placeholder={t('rejection_note_placeholder')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <button className="btn danger" onClick={() => void act(() => rejectTask(task.id, reason), t('returned_as_draft'))}>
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
              <button key={s.value} className="filter" onClick={() => void act(() => setTaskStatus(task.id, s.value), t('moved_to').replace('{status}', t(s.label)))}>
                → {t(s.label)}
              </button>
            ))}
        </div>
      )}
      {(task.status === 'on_hold' || task.status === 'canceled') && (isCreator || isLead) && (
        <div style={{ display: 'flex', gap: 6, marginTop: 14 }}>
          <button className="filter" onClick={() => void act(() => setTaskStatus(task.id, 'active'), t('task_reactivated'))}>
            → {t('reactivate')}
          </button>
        </div>
      )}

      <dl className="kv" style={{ marginTop: 16 }}>
        <dt>{t('description')}</dt>
        <dd style={{ fontWeight: 500 }}>{task.description || (task._redacted ? t('hidden_content') : '—')}</dd>
        <dt>{t('assignees')}</dt>
        <dd>{task.assignee_names.length ? task.assignee_names.join(', ') : '—'}</dd>
        <dt>{t('deadline')}</dt>
        <dd>{fmtDate(task.deadline, lang)}</dd>
        <dt>{t('team')}</dt>
        <dd>{task.team_name}</dd>
        <dt>{t('creator')}</dt>
        <dd>{task.creator_name || '—'}</dd>
        <dt>{t('opened')}</dt>
        <dd>{fmtDate(task.opened_at, lang)}</dd>
        <dt>{t('attach')}</dt>
        <dd>{task.attachments ? <a href={task.attachments}>{t('open_file')}</a> : '—'}</dd>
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
            placeholder={t('report_placeholder')}
          />
          <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => void act(() => saveTaskReport(task.id, report), t('report_saved'))}>
            {t('save_report')}
          </button>
        </>
      ) : (
        <div className="muted" style={{ fontSize: 11 }}>
          {task.report_text || t('no_report_yet')}
        </div>
      )}

      <div className="cardtop" style={{ padding: '18px 0 6px' }}>
        <h2>{t('comments')}</h2>
        <span className="muted">{t('immutable_label')} · {events.length}</span>
      </div>
      <div className="timeline">
        {events.length === 0 && <div className="muted" style={{ fontSize: 11 }}>{t('no_events')}</div>}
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
