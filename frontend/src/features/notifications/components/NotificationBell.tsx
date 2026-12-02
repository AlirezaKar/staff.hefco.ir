import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNotifications } from '../hooks/useNotifications'
import { fmtRelative } from '../../../lib/format'
import { useI18n } from '../../../lib/i18n'
import { useClickOutside } from '../../../hooks/useClickOutside'

export function NotificationBell() {
  const { items, unread, readOne, readAll } = useNotifications()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { lang, t } = useI18n()
  const navigate = useNavigate()
  useClickOutside(ref, () => setOpen(false))

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label={t('notifications_label')}>
        ◔
        {unread > 0 && <span className="dot" />}
      </button>
      {open && (
        <div className="notif-panel">
          <header>
            <span>{t('notifications_label')} {unread > 0 ? `· ${unread}` : ''}</span>
            <button className="link" onClick={() => void readAll()}>
              {t('mark_all_read')}
            </button>
          </header>
          <div className="notif-list">
            {items.length === 0 && <div className="empty">{t('no_notifications')}</div>}
            {items.slice(0, 30).map((n) => (
              <div
                key={n.id}
                className={`notif ${n.is_read ? '' : 'unread'}`}
                onClick={() => {
                  void readOne(n.id)
                  if (n.link) navigate(n.link.startsWith('/') ? n.link : `/tasks/${n.link}`)
                  setOpen(false)
                }}
              >
                <b>
                  {n.is_urgent ? '● ' : ''}
                  {n.title}
                </b>
                {n.body && <div className="muted">{n.body}</div>}
                <div className="muted" style={{ fontSize: 9.5, marginTop: 3 }}>
                  {fmtRelative(n.created_at, lang)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
