import type { TaskStatus } from './types'

export const fmtDate = (value: string | null | undefined, lang = 'en') => {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  const locale = lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US'
  return d.toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' })
}

export const fmtTime = (value: string | null | undefined, lang = 'en') => {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const locale = lang === 'fa' ? 'fa-IR' : lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr-FR' : 'en-US'
  return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}

export const fmtRelative = (value: string, lang = 'en') => {
  const diff = Date.now() - new Date(value).getTime()
  const mins = Math.round(diff / 60000)
  const locale = lang === 'fa' ? 'fa' : lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr' : 'en'
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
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
