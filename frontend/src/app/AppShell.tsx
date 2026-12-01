import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useI18n, type DictKey, type Lang } from '../lib/i18n'
import { Avatar } from '../components/Avatar'
import { NotificationBell } from '../features/notifications/components/NotificationBell'
import { DarkModeToggle } from '../features/settings/components/DarkModeToggle'

const NAV: { to: string; key: DictKey; icon: string }[] = [
  { to: '/', key: 'overview', icon: '▦' },
  { to: '/tasks', key: 'tasks', icon: '✓' },
  { to: '/people', key: 'people', icon: '♙' },
  { to: '/messages', key: 'messages', icon: '◌' },
  { to: '/meetings', key: 'meetings', icon: '▣' },
  { to: '/reports', key: 'reports', icon: '◈' },
  { to: '/profile', key: 'profile', icon: '◉' },
  { to: '/settings', key: 'settings', icon: '⚙' },
]

const POSITION_LABEL: Record<string, string> = {
  ceo: 'Chief Executive',
  hr: 'People Operations',
  leader: 'Team Leader',
  member: 'Team Member',
}

export default function AppShell() {
  const { user } = useAuth()
  const { t, lang, setLang } = useI18n()
  const location = useLocation()
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  useEffect(() => {
    setQ('')
  }, [location.pathname])

  const active = NAV.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)))
  const crumbKey: DictKey = active ? active.key : location.pathname.startsWith('/search') ? 'search_results' : 'overview'

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <i>◒</i>
          <span>orbito</span>
        </div>
        <nav className="nav">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'on' : '')}>
              <b>{n.icon}</b>
              <span>{t(n.key)}</span>
            </NavLink>
          ))}
        </nav>
        <Link to="/profile" className="profile" aria-label="Open my profile">
          <Avatar name={user?.full_name} initials={user?.initials} src={user?.profile_picture} />
          <div>
            <b>{user?.full_name || user?.username}</b>
            <small className="muted">{POSITION_LABEL[user?.position || 'member']}</small>
          </div>
        </Link>
      </aside>
      <main className="content">
        <div className="top">
          <span className="crumb">
            Orbito / <span>{t(crumbKey)}</span>
          </span>
          <div className="top-right">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`)
              }}
            >
              <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`⌕ ${t('search')}`} aria-label={t('search')} />
            </form>
            <select className="lang" value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t('language')}>
              <option value="en">EN · English</option>
              <option value="fa">FA · فارسی</option>
              <option value="fr">FR · Français</option>
              <option value="ar">AR · العربية</option>
              <option value="zh">中文 · 简体中文</option>
              <option value="de">DE · Deutsch</option>
              <option value="ja">日本語 · 日本語</option>
            </select>
            <DarkModeToggle />
            <NotificationBell />
            <Link to="/profile" aria-label="Open my profile"><Avatar name={user?.full_name} initials={user?.initials} src={user?.profile_picture} /></Link>
          </div>
        </div>
        <Outlet />
      </main>
    </div>
  )
}
