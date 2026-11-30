import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { ChatWindow } from '../features/chat/components/ChatWindow'
import { fetchRooms, searchMessages, updateRoom, archiveRoom } from '../features/chat/api/chatApi'
import { useAuth, isHigherUp } from '../features/auth/hooks/useAuth'
import { useToast } from '../components/Toast'
import { useI18n } from '../lib/i18n'
import type { ChatMessage, ChatRoom } from '../lib/types'

export default function MessagesPage() {
  const { user } = useAuth()
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const [rooms, setRooms] = useState<ChatRoom[]>([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ChatMessage[] | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const toast = useToast()

  const reloadRooms = () =>
    void fetchRooms().then((list) => {
      setRooms(list)
    })

  useEffect(() => {
    void fetchRooms().then((list) => {
      setRooms(list)
      if (!params.get('room') && list.length) setParams({ room: String(list[0].id) }, { replace: true })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const activeId = Number(params.get('room') || 0)
  const active = rooms.find((r) => r.id === activeId) || rooms[0]

  const channels = useMemo(() => rooms.filter((r) => r.kind === 'channel'), [rooms])
  const groups = useMemo(() => rooms.filter((r) => r.kind === 'group'), [rooms])

  const isAdmin = (room?: ChatRoom) => {
    if (!room || !user) return false
    return (
      room.admins.includes(user.id) ||
      user.position === 'ceo' ||
      user.position === 'leader' ||
      isHigherUp(user)
    )
  }

  const canWrite = (room?: ChatRoom) => {
    if (!room) return false
    if (room.kind === 'group') return room.permissions?.can_send !== false
    return isAdmin(room)
  }

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) {
      setResults(null)
      return
    }
    setResults(await searchMessages(query.trim()))
  }

  return (
    <>
      <PageHeader eyebrow="People operations" title={t('messages')} sub={t('messages_sub')} />
      <form className="toolbar" onSubmit={runSearch}>
        <input className="search" style={{ minWidth: 240 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search messages & decisions…" />
        <button className="btn ghost">Search</button>
        {results && (
          <button type="button" className="link" onClick={() => setResults(null)}>
            clear
          </button>
        )}
      </form>
      {results ? (
        <section className="card" style={{ padding: '6px 0' }}>
          <div className="cardtop">
            <h2>Search results · {results.length}</h2>
          </div>
          {results.map((m) => (
            <div className="event" key={m.id} style={{ padding: '10px 19px' }}>
              <b>{m.author_name}</b> · {m.body}
            </div>
          ))}
          {results.length === 0 && <div className="empty">No matching messages</div>}
        </section>
      ) : (
        <section className="card chat">
          <aside className="channels">
            <h4>{t('channels')}</h4>
            {channels.map((r) => (
              <button key={r.id} className={active?.id === r.id ? 'on' : ''} onClick={() => setParams({ room: String(r.id) })}>
                # {r.name}
              </button>
            ))}
            <h4>{t('groups')}</h4>
            {groups.map((r) => (
              <button key={r.id} className={active?.id === r.id ? 'on' : ''} onClick={() => setParams({ room: String(r.id) })}>
                ◌ {r.name}
              </button>
            ))}
            {rooms.length === 0 && <div className="muted" style={{ fontSize: 10.5, padding: 8 }}>No conversations yet</div>}
          </aside>
          {active ? (
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              {isAdmin(active) && (
                <div style={{ display: 'flex', gap: 8, padding: '10px 14px', borderBottom: '1px solid var(--line)', flexWrap: 'wrap' }}>
                  <button className="filter" onClick={() => setSettingsOpen((o) => !o)}>
                    ⚙ Chat permissions
                  </button>
                  <button
                    className="filter"
                    onClick={async () => {
                      await archiveRoom(active.id, !active.is_archived)
                      toast(active.is_archived ? 'Chat restored' : 'Chat archived — history kept')
                      reloadRooms()
                    }}
                  >
                    {active.is_archived ? 'Unarchive chat' : 'Archive chat'}
                  </button>
                </div>
              )}
              {settingsOpen && isAdmin(active) && (
                <div className="card" style={{ borderRadius: 0, borderInline: 0, padding: '12px 14px' }}>
                  <div className="muted" style={{ fontSize: 10.5, marginBottom: 8 }}>
                    Telegram-style per-chat permissions. Deletion always stays admin-only.
                  </div>
                  {(
                    [
                      ['can_send', 'Members can send messages'],
                      ['can_edit', 'Members can edit their own messages'],
                      ['can_add_members', 'Members can add people'],
                      ['can_pin', 'Members can pin messages'],
                    ] as const
                  ).map(([key, label]) => {
                    const on = active.permissions?.[key] !== false
                    return (
                      <div className="setting" key={key} style={{ padding: '9px 0' }}>
                        <span style={{ fontSize: 11.5 }}>{label}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-label={label}
                          className={`switch ${on ? 'on' : 'off'}`}
                          aria-checked={on}
                          onClick={async () => {
                            await updateRoom(active.id, { permissions: { ...active.permissions, [key]: !on } })
                            toast('Permission updated')
                            reloadRooms()
                          }}
                        ><span /></button>
                      </div>
                    )
                  })}
                </div>
              )}
              <ChatWindow room={active} canWrite={canWrite(active)} isAdmin={isAdmin(active)} />
            </div>
          ) : (
            <div className="empty">No rooms</div>
          )}
        </section>
      )}
    </>
  )
}
