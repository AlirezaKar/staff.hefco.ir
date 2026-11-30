import type { TaskStatus } from '../lib/types'
import { STATUS_TONE } from '../lib/format'

const LABEL: Record<TaskStatus, string> = {
  pending_approval: 'Review',
  active: 'Active',
  on_hold: 'On hold',
  canceled: 'Canceled',
  completed: 'Done',
}

export function StatusPill({ status }: { status: TaskStatus }) {
  return <span className={`pill ${STATUS_TONE[status]}`}>{LABEL[status]}</span>
}
