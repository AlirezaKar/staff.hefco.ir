import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage, ChatRoom } from '../../../lib/types'
import { useAuth } from '../../auth/hooks/useAuth'
import { editMessage, fetchMessages, sendMessage } from '../api/chatApi'
import { wsUrl } from '../../../lib/api'
import { fmtTime } from '../../../lib/format'
import { useI18n } from '../../../lib/i18n'

function renderBody(body: string) {
  const parts = body.split(/(@\w+)/g)
  return parts.map((p, i) => (p.startsWith('@') ? <span className="mention" key={i}>{p}</span> : <span key={i}>{p}</span>))
}

export function ChatWindow({ room, canWrite, isAdmin }: { room: ChatRoom; canWrite: boolean; isAdmin: boolean }) {
  const { user } = useAuth()
  const { t, lang } = useI18n()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [connected, setConnected] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editDraft, setEditDraft] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WebSocket | null>(null)

  const load = useCallback(async () => {
    try {
      setMessages(await fetchMessages(room.id))
    } catch {
      /* ignore */
    }
  }, [room.id])

  useEffect(() => {
    void load()
    let ws: WebSocket | null = null
    try {
      ws = new WebSocket(wsUrl(`/ws/chat/${room.id}/`))
      wsRef.current = ws
      ws.onopen = () => setConnected(true)
      ws.onclose = () => setConnected(false)
      ws.onmessage = (ev) => {
        const data = JSON.parse(ev.data)
        if (data.type && data.type !== 'chat.message') return
        // realtime echo arrives before we know the DB id; re-sync to keep ids canonical
        void load()
      }
    } catch {
      setConnected(false)
    }
    return () => {
      ws?.close()
      wsRef.current = null
    }
  }, [room.id, load])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const body = draft.trim()
    if (!body) return
    setDraft('')
    try {
      await sendMessage(room.id, body)
      await load()
    } catch (err) {
      setDraft(body)
      window.alert(err instanceof Error ? err.message : 'Could not send')
    }
  }

  const saveEdit = async (id: number) => {
    if (!editDraft.trim()) return
    await editMessage(id, editDraft)
    setEditingId(null)
    await load()
  }

  return (
    <div className="conv">
      <div className="convhead">
        <span>
          {room.kind === 'channel' ? '# ' : '◌ '}
          {room.name.toLowerCase().endsWith(room.kind === 'channel' ? ' announcements' : ' group') ? `${room.name.slice(0, -(room.kind === 'channel' ? ' announcements' : ' group').length)} ${t(room.kind === 'channel' ? 'announcements' : 'group_label')}` : room.name}
        </span>
        <span className="muted" style={{ fontWeight: 500 }}>
          <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: 4, background: connected ? '#3fbf8f' : '#c9a24a', marginInlineEnd: 5 }} />
          {connected ? t('live') : t('reconnecting')} · {room.kind === 'channel' ? t('announcement_channel') : t('group_chats')}
          {room.is_archived && ` · ${t('archived_readonly')}`}
        </span>
      </div>
      <div className="msgs">
        {messages.length === 0 && <div className="empty">{t('no_data')}</div>}
        {messages.map((m) => {
          const mine = m.author === user?.id
          return (
            <div className={`msg ${mine ? 'me' : ''}`} key={m.id}>
              {!mine && <b>{m.author_name}</b>}
              {editingId === m.id ? (
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="search"
                    style={{ minWidth: 0, padding: 6 }}
                    value={editDraft}
                    onChange={(e) => setEditDraft(e.target.value)}
                    autoFocus
                  />
                  <button className="link" onClick={() => void saveEdit(m.id)}>
                    {t('save')}
                  </button>
                </div>
              ) : (
                <div>{renderBody(m.body)}</div>
              )}
              <div className="meta">
                {fmtTime(m.created_at, lang)}
                {m.is_edited && ` · ${t('edited_label')}`}
                {mine && editingId !== m.id && (
                  <>
                    {' · '}
                    <a
                      href="#"
                      onClick={(e) => {
                        e.preventDefault()
                        setEditingId(m.id)
                        setEditDraft(m.body)
                      }}
                    >
                      {t('edit')}
                    </a>
                  </>
                )}
                {isAdmin && (
                  <>
                    {' · '}
                    <a
                      href="#"
                      onClick={async (e) => {
                        e.preventDefault()
                        const { deleteMessage } = await import('../api/chatApi')
                        await deleteMessage(m.id)
                        await load()
                      }}
                    >
                      {t('delete')}
                    </a>
                  </>
                )}
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>
      {canWrite && !room.is_archived ? (
        <form className="compose" onSubmit={submit}>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('write_msg')} />
          <button className="btn">{t('send')}</button>
        </form>
      ) : (
        <div className="compose muted" style={{ fontSize: 11 }}>
          {t('read_only_channel')}
        </div>
      )}
    </div>
  )
}
