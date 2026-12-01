import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useI18n, type DictKey, type Lang } from '../lib/i18n'
import { Avatar } from '../components/Avatar'
import { NotificationBell } from '../features/notifications/components/NotificationBell'
import { DarkModeToggle } from '../features/settings/components/DarkModeToggle'
import { useTasks } from '../features/tasks/hooks/useTasks'

const NAV_GROUPS: { id: string; label: DictKey; items: { to: string; key: DictKey; icon: string; badge?: 'pending' }[] }[] = [
  { id: 'workspace', label: 'nav_workspace', items: [
    { to: '/', key: 'overview', icon: '▦' },
    { to: '/tasks', key: 'tasks', icon: '✓', badge: 'pending' },
  ] },
  { id: 'collaboration', label: 'nav_collaboration', items: [
    { to: '/people', key: 'people', icon: '♙' },
    { to: '/messages', key: 'messages', icon: '◌' },
    { to: '/meetings', key: 'meetings', icon: '▣' },
  ] },
  { id: 'insights', label: 'nav_insights', items: [
    { to: '/reports', key: 'reports', icon: '◈' },
    { to: '/about', key: 'about', icon: 'ⓘ' },
  ] },
  { id: 'account', label: 'nav_account', items: [
    { to: '/policies', key: 'company_policies', icon: '▤' },
    { to: '/contacts', key: 'contacts', icon: '♧' },
  ] },
]

const POSITION_KEY: Record<string, DictKey> = {
  ceo: 'role_ceo', hr: 'role_hr', leader: 'role_leader', member: 'role_member',
}

const languageOptions: { value: Lang; label: string }[] = [
  { value: 'en', label: 'EN · English' }, { value: 'fa', label: 'FA · فارسی' },
  { value: 'fr', label: 'FR · Français' }, { value: 'ar', label: 'AR · العربية' },
  { value: 'zh', label: '中文 · 简体中文' }, { value: 'de', label: 'DE · Deutsch' },
  { value: 'ja', label: '日本語 · 日本語' },
]

export default function AppShell() {
  const { user, logout } = useAuth()
  const { t, lang, setLang } = useI18n()
  const location = useLocation()
  const navigate = useNavigate()
  const { tasks } = useTasks()
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem('sidebar-collapsed')
    return saved === null ? window.innerWidth <= 1000 && window.innerWidth > 620 : saved === 'true'
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ workspace: true, collaboration: true, insights: true, account: true })
  const [globalSearch, setGlobalSearch] = useState('')
  const sidebarSearchRef = useRef<HTMLInputElement>(null)
  const accountMenuRef = useRef<HTMLDivElement>(null)
  const pendingCount = tasks.filter((task) => task.status === 'pending_approval' && !task.is_draft).length

  const active = NAV_GROUPS.flatMap((group) => group.items).find((item) => item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to))
  const crumbKey: DictKey = active?.key ?? (location.pathname.startsWith('/search') ? 'search_results' : 'overview')
  const filteredGroups = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => !needle || t(item.key).toLocaleLowerCase().includes(needle)),
    })).filter((group) => !needle || group.items.length > 0)
  }, [query, t])

  useEffect(() => {
    localStorage.setItem('sidebar-collapsed', String(collapsed))
  }, [collapsed])

  useEffect(() => {
    setQuery('')
    setMobileOpen(false)
    setAccountOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (collapsed) setCollapsed(false)
        window.setTimeout(() => sidebarSearchRef.current?.focus(), 30)
      }
      if (event.key === 'Escape') {
        setAccountOpen(false)
        setMobileOpen(false)
        sidebarSearchRef.current?.blur()
      }
    }
    const onPointerDown = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) setAccountOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [collapsed])

  const toggleGroup = (id: string) => setOpenGroups((current) => ({ ...current, [id]: !current[id] }))
  const doLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }
  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const value = globalSearch.trim()
    if (value) navigate(`/search?q=${encodeURIComponent(value)}`)
  }

  return (
    <div className={`app sidebar-app${collapsed ? ' sidebar-collapsed' : ''}${mobileOpen ? ' mobile-sidebar-open' : ''}`}>
      {mobileOpen && <button className="sidebar-overlay" aria-label={t('close_menu')} onClick={() => setMobileOpen(false)} />}
      <aside className={`side app-sidebar${collapsed ? ' collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`}>
        <div className="sidebar-brand-row">
          <Link to="/" className="brand" aria-label={t('brand_home')}>
            <i>◒</i><span>orbito</span>
          </Link>
          <button className="sidebar-collapse" onClick={() => setCollapsed((value) => !value)} aria-label={t(collapsed ? 'expand_sidebar' : 'collapse_sidebar')} title={t(collapsed ? 'expand_sidebar' : 'collapse_sidebar')}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7" /></svg>
          </button>
        </div>

        <form className="sidebar-search" onSubmit={(event) => { event.preventDefault(); if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`) }}>
          <button type="button" className="sidebar-search-icon" aria-label={t('sidebar_search')} title={t('sidebar_search')} onClick={() => {
            if (collapsed) { setCollapsed(false); window.setTimeout(() => sidebarSearchRef.current?.focus(), 30) }
            else sidebarSearchRef.current?.focus()
          }}>⌕</button>
          <input ref={sidebarSearchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('sidebar_search')} aria-label={t('sidebar_search')} />
          <kbd>⌘K</kbd>
        </form>

        <nav className="nav sidebar-nav" aria-label={t('overview')}>
          {filteredGroups.map((group) => (
            <section className={`sidebar-group${openGroups[group.id] ? ' is-open' : ''}`} key={group.id}>
              <button className="sidebar-group-heading" aria-expanded={!!openGroups[group.id]} onClick={() => { if (collapsed) { setCollapsed(false); setOpenGroups((current) => ({ ...current, [group.id]: true })) } else toggleGroup(group.id) }} title={collapsed ? t(group.label) : undefined}>
                <span>{t(group.label)}</span><i aria-hidden="true">⌄</i>
              </button>
              {openGroups[group.id] && <div className="sidebar-group-items">
                {group.items.map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.to === '/'} title={collapsed ? t(item.key) : undefined} className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                    <span className="sidebar-link-icon" aria-hidden="true">{item.icon}</span>
                    <span className="sidebar-link-text">{t(item.key)}</span>
                    {item.badge === 'pending' && pendingCount > 0 && <span className="sidebar-badge" aria-label={`${pendingCount} ${t('pending')}`}>{pendingCount > 99 ? '99+' : pendingCount}</span>}
                    <span className="sidebar-tooltip" role="tooltip">{t(item.key)}</span>
                  </NavLink>
                ))}
              </div>}
            </section>
          ))}
          {filteredGroups.length === 0 && <div className="sidebar-no-results">{t('no_data')}</div>}
        </nav>

        <div className="sidebar-footer" ref={accountMenuRef}>
          {accountOpen && <div className="sidebar-account-menu">
            <Link to="/profile" onClick={() => setAccountOpen(false)}><span>◉</span>{t('profile')}</Link>
            <Link to="/settings" onClick={() => setAccountOpen(false)}><span>⚙</span>{t('settings')}</Link>
            <button className="danger" onClick={() => void doLogout()}><span>↪</span>{t('logout')}</button>
          </div>}
          <div className="sidebar-user-row">
            <Link to="/profile" className="sidebar-user" title={collapsed ? user?.full_name : undefined} onClick={() => setMobileOpen(false)}>
              <Avatar name={user?.full_name} initials={user?.initials} src={user?.profile_picture} />
              <span className="sidebar-user-info"><b>{user?.full_name || user?.username}</b><small>{t(POSITION_KEY[user?.position || 'member'] || 'role_member')}</small></span>
            </Link>
            <button className="sidebar-user-more" aria-label={t('account_options')} aria-expanded={accountOpen} onClick={() => setAccountOpen((value) => !value)}>•••</button>
          </div>
        </div>
      </aside>

      <main className="content sidebar-content">
        <div className="top">
          <button className="mobile-sidebar-toggle" aria-label={t(mobileOpen ? 'close_menu' : 'open_menu')} onClick={() => setMobileOpen((value) => !value)}>{mobileOpen ? '×' : '☰'}</button>
          <span className="crumb">Orbito / <span>{t(crumbKey)}</span></span>
          <div className="top-right">
            <form onSubmit={submitSearch}>
              <input className="search" value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} placeholder={`⌕ ${t('search')}`} aria-label={t('search')} />
            </form>
            <select className="lang" value={lang} onChange={(event) => setLang(event.target.value as Lang)} aria-label={t('language')}>
              {languageOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
            </select>
            <DarkModeToggle />
            <NotificationBell />
            <Link to="/profile" aria-label={t('profile')}><Avatar name={user?.full_name} initials={user?.initials} src={user?.profile_picture} /></Link>
          </div>
        </div>
        <Outlet />
      </main>
    </div>
  )
}
