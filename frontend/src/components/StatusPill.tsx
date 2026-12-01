import type { TaskStatus } from '../lib/types'
import { STATUS_TONE } from '../lib/format'
import { useI18n, type DictKey } from '../lib/i18n'

const LABEL: Record<TaskStatus, DictKey> = {
  pending_approval: 'status_review',
  active: 'status_active',
  on_hold: 'on_hold',
  canceled: 'canceled',
  completed: 'done',
}

export function StatusPill({ status }: { status: TaskStatus }) {
  const { t } = useI18n()
  return <span className={`pill ${STATUS_TONE[status]}`}>{t(LABEL[status])}</span>
}
