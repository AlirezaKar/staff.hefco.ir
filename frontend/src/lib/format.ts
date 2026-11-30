import type { TaskStatus } from './types'

export const fmtDate = (value: string | null | undefined, lang = 'en') => {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export const fmtTime = (value: string | null | undefined, lang = 'en') => {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString(lang === 'fa' ? 'fa-IR' : 'en-US', { hour: '2-digit', minute: '2-digit' })
}

export const fmtRelative = (value: string, lang = 'en') => {
  const diff = Date.now() - new Date(value).getTime()
  const mins = Math.round(diff / 60000)
  const rtf = new Intl.RelativeTimeFormat(lang === 'fa' ? 'fa' : 'en', { numeric: 'auto' })
  if (Math.abs(mins) < 60) return rtf.format(-mins, 'minute')
  const hours = Math.round(mins / 60)
  if (Math.abs(hours) < 24) return rtf.format(-hours, 'hour')
  return rtf.format(-Math.round(hours / 24), 'day')
}

export const STATUS_TONE: Record<TaskStatus, string> = {
  pending_approval: 'review',
  active: 'ok',
  on_hold: 'hold',
  canceled: 'muted',
  completed: 'done',
}
