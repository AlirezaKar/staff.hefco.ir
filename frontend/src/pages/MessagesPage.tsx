import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { ChatWindow } from '../features/chat/components/ChatWindow'
import { fetchRooms, searchMessages, updateRoom, archiveRoom } from '../features/chat/api/chatApi'
import { useAuth, isHigherUp } from '../features/auth/hooks/useAuth'
import { useToast } from '../components/Toast'
import { useI18n } from '../lib/i18n'
import { fmtRelative } from '../lib/format'
import type { ChatMessage, ChatRoom } from '../lib/types'

function roomInitials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?'
}

export default function MessagesPage() {
  const { user } = useAuth()
  const { t, lang } = useI18n()
  const [params, setParams] = useSearchParams()
  const [rooms, setRooms] = useState<ChatRoom[]>([])
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ChatMessage[] | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [roomFilter, setRoomFilter] = useState<'all' | 'channels' | 'groups' | 'archived'>('all')
  const [roomQuery, setRoomQuery] = useState('')
  const toast = useToast()

  const reloadRooms = () =>
    void fetchRooms().then((list) => {
      setRooms(list)
    })

  useEffect(() => {
    void fetchRooms().then((list) => {
      setRooms(list)
      if (!params.get('room') && list.length) setParams({ room: String((list.find((room) => !room.is_archived) || list[0]).id) }, { replace: true })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const activeId = Number(params.get('room') || 0)
  const active = rooms.find((r) => r.id === activeId) || rooms[0]

  const shownRooms = useMemo(() => rooms.filter((room) => {
    const matchesArchive = roomFilter === 'archived' ? room.is_archived : !room.is_archived
    const matchesKind = roomFilter === 'channels' ? room.kind === 'channel' : roomFilter === 'groups' ? room.kind === 'group' : true
    return matchesArchive && matchesKind && room.name.toLocaleLowerCase().includes(roomQuery.trim().toLocaleLowerCase())
  }), [rooms, roomFilter, roomQuery])
  const channels = useMemo(() => shownRooms.filter((r) => r.kind === 'channel'), [shownRooms])
  const groups = useMemo(() => shownRooms.filter((r) => r.kind === 'group'), [shownRooms])
  // Room names are user-created data: never translate or rewrite them.
  const localRoomName = (room: ChatRoom) => room.name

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

  const renderRoom = (r: ChatRoom) => (
    <button key={r.id} className={`chat-item ${active?.id === r.id ? 'active' : ''}`} onClick={() => setParams({ room: String(r.id) })}>
      <span className={`chat-av ${r.kind === 'channel' ? 'channel sq' : 'group'} ${r.is_archived ? 'archived' : ''}`}>
        {r.kind === 'channel' ? '#' : roomInitials(r.name)}
      </span>
      <span className="ci-main">
        <span className="ci-top">
          <strong>{r.kind === 'channel' ? '# ' : ''}{localRoomName(r)}</strong>
          {r.last_message_at && <time>{fmtRelative(r.last_message_at, lang)}</time>}
        </span>
        <span className="ci-preview">
          {r.last_message_body ? <><b>{r.last_message_author}:</b> {r.last_message_body}</> : t('no_data')}
        </span>
      </span>
    </button>
  )

  return (
    <>
      <PageHeader eyebrow={t('nav_collaboration')} title={t('messages')} sub={t('messages_sub')} />
      <form className="toolbar" onSubmit={runSearch}>
        <input className="search" style={{ minWidth: 240 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('search_messages')} />
        <button className="btn ghost">{t('search_button')}</button>
        {results && (
          <button type="button" className="link" onClick={() => setResults(null)}>
            {t('clear')}
          </button>
        )}
      </form>
      {results ? (
        <section className="card" style={{ padding: '6px 0' }}>
          <div className="cardtop">
            <h2>{t('search_results_count').replace('{count}', String(results.length))}</h2>
          </div>
          {results.map((m) => (
            <div className="event" key={m.id} style={{ padding: '10px 19px' }}>
              <b>{m.author_name}</b> · {m.body}
            </div>
          ))}
          {results.length === 0 && <div className="empty">{t('no_matching_messages')}</div>}
        </section>
      ) : (
        <section className="card chat-shell">
          <aside className="chat-list-col">
            <div className="cl-head">
              <h2>{t('messages')}</h2>
              <span className="cl-count">{rooms.filter((r) => !r.is_archived).length}</span>
            </div>
            <div className="cl-search">
              <label className="cl-search-box"><span>⌕</span><input value={roomQuery} onChange={(event) => setRoomQuery(event.target.value)} placeholder={t('chat_search')} aria-label={t('chat_search')} /></label>
              <div className="cl-chips" role="group" aria-label={t('messages')}>
                {(['all','channels','groups','archived'] as const).map((filter) => <button key={filter} className={roomFilter === filter ? 'active' : ''} onClick={() => setRoomFilter(filter)}>{t(({ all: 'filter_all', channels: 'filter_channels', groups: 'filter_groups', archived: 'filter_archived' } as const)[filter])}</button>)}
              </div>
            </div>
            <div className="cl-scroll">
              {channels.length > 0 && <div className="cl-label">{t('channels_label')}</div>}
              {channels.map(renderRoom)}
              {groups.length > 0 && <div className="cl-label">{t('group_chats')}</div>}
              {groups.map(renderRoom)}
              {shownRooms.length === 0 && <div className="cl-empty">{t(roomFilter === 'archived' ? 'no_archived_chats' : 'no_conversations')}</div>}
            </div>
          </aside>
          {active ? (
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, flex: 1 }}>
              {isAdmin(active) && (
                <div className="conv-tools">
                  <button className="filter" onClick={() => setSettingsOpen((o) => !o)}>
                    ⚙ {t('chat_permissions')}
                  </button>
                  <button
                    className="filter"
                    onClick={async () => {
                      await archiveRoom(active.id, !active.is_archived)
                      toast(active.is_archived ? t('chat_restored') : t('chat_archived'))
                      reloadRooms()
                    }}
                  >
                    {active.is_archived ? t('unarchive_chat') : t('archive_chat')}
                  </button>
                </div>
              )}
              {settingsOpen && isAdmin(active) && (
                <div className="perm-panel">
                  <div className="muted" style={{ fontSize: 10.5, marginBottom: 8 }}>
                    {t('chat_permission_explanation')}
                  </div>
                  {(
                    [
                      ['can_send', 'members_can_send'],
                      ['can_edit', 'members_can_edit'],
                      ['can_add_members', 'members_can_add'],
                      ['can_pin', 'members_can_pin'],
                    ] as const
                  ).map(([key, label]) => {
                    const on = active.permissions?.[key] !== false
                    return (
                      <div className="setting" key={key} style={{ padding: '9px 0' }}>
                        <span style={{ fontSize: 11.5 }}>{t(label)}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-label={label}
                          className={`switch ${on ? 'on' : 'off'}`}
                          aria-checked={on}
                          onClick={async () => {
                            await updateRoom(active.id, { permissions: { ...active.permissions, [key]: !on } })
                            toast(t('permission_updated'))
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
            <div className="empty">{t('no_rooms')}</div>
          )}
        </section>
      )}
    </>
  )
}
