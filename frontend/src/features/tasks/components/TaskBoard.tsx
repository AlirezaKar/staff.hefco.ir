import type { Task, TaskStatus } from '../../../lib/types'
import { StatusPill } from '../../../components/StatusPill'
import { fmtDate } from '../../../lib/format'
import { useI18n, type DictKey } from '../../../lib/i18n'

const COLUMNS: { status: TaskStatus; label: DictKey }[] = [
  { status: 'pending_approval', label: 'to_review' },
  { status: 'active', label: 'inprog' },
  { status: 'on_hold', label: 'on_hold' },
  { status: 'completed', label: 'done' },
]

export function TaskBoard({ tasks, onSelect, lang }: { tasks: Task[]; onSelect: (t: Task) => void; lang: string }) {
  const { t } = useI18n()
  return (
    <section className="board">
      {COLUMNS.map((col) => {
        const items = tasks.filter((x) => x.status === col.status)
        return (
          <div className="column" key={col.status}>
            <h3>
              <span>{t(col.label)}</span>
              <span className="muted">{items.length}</span>
            </h3>
            {items.map((task) => (
              <article className="ticket" key={task.id} onClick={() => onSelect(task)}>
                <b>{task.title}</b>
                {task.is_draft && (
                  <span className="badge" style={{ marginInlineStart: 6 }}>
                    {t('unpublished')}
                  </span>
                )}
                <small>
                  {task.team_name} · {task.assignee_names.length ? task.assignee_names.join(', ') : t('unassigned')}
                </small>
                <small>{task.deadline ? t('due_on').replace('{date}', fmtDate(task.deadline, lang)) : t('opened_on').replace('{date}', fmtDate(task.opened_at, lang))}</small>
              </article>
            ))}
            {items.length === 0 && <div className="muted" style={{ fontSize: 10.5, padding: '4px 6px' }}>—</div>}
          </div>
        )
      })}
      {tasks.some((x) => x.status === 'canceled') && (
        <div className="column" style={{ gridColumn: 'span 4', minHeight: 0 }}>
          <h3>{t('canceled')}</h3>
          {tasks
            .filter((x) => x.status === 'canceled')
            .map((task) => (
              <article className="ticket" key={task.id} onClick={() => onSelect(task)}>
                <b>{task.title}</b>
                <StatusPill status={task.status} />
              </article>
            ))}
        </div>
      )}
    </section>
  )
}
