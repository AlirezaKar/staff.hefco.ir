import { useEffect, useState } from 'react'
import { useI18n } from '../../../lib/i18n'

const isDark = () => document.documentElement.getAttribute('data-theme') === 'dark'

export function DarkModeToggle() {
  const { t } = useI18n()
  const [dark, setDark] = useState(isDark)

  // stay in sync when another toggle (header / settings page) flips the theme
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(isDark()))
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    if (dark) document.documentElement.setAttribute('data-theme', 'dark')
    else document.documentElement.removeAttribute('data-theme')
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  return (
    <button className="icon-btn" onClick={() => setDark((d) => !d)} title={t('dark')} aria-label={t('toggle_dark_mode')}>
      {dark ? '☀' : '☾'}
    </button>
  )
}
