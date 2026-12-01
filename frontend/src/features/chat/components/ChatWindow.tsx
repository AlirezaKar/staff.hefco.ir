import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChatMessage, ChatRoom } from '../../../lib/types'
import { useAuth } from '../../auth/hooks/useAuth'
import { deleteMessage, editMessage, fetchMessages, sendMessage } from '../api/chatApi'
import { wsUrl } from '../../../lib/api'
import { fmtDate, fmtTime } from '../../../lib/format'
import { useI18n } from '../../../lib/i18n'

function renderBody(body: string) {
  const parts = body.split(/(@\w+)/g)
  return parts.map((p, i) => (p.startsWith('@') ? <span className="mention" key={i}>{p}</span> : <span key={i}>{p}</span>))
}

function initialsOf(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?'
}

function dayKey(iso: string) {
  return new Date(iso).toDateString()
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
      window.alert(err instanceof Error ? err.message : t('message_send_error'))
    }
  }

  const saveEdit = async (id: number) => {
    if (!editDraft.trim()) return
    await editMessage(id, editDraft)
    setEditingId(null)
    await load()
  }

  const grouped = useMemo(() => {
    const out: { day: string; items: ChatMessage[] }[] = []
    for (const m of messages) {
      const key = dayKey(m.created_at)
      const last = out[out.length - 1]
      if (last && last.day === key) last.items.push(m)
      else out.push({ day: key, items: [m] })
    }
    return out
  }, [messages])

  return (
    <div className="conv-col">
      <div className="conv-head">
        <span className={`chat-av ${room.kind === 'channel' ? 'channel sq' : 'group'}`}>{room.kind === 'channel' ? '#' : initialsOf(room.name)}</span>
        <div className="conv-t">
          <strong>{room.kind === 'channel' ? '# ' : ''}{room.name}</strong>
          <small>
            <span className="live-dot" style={{ background: connected ? '#3fbf8f' : '#c9a24a' }} />
            {connected ? t('live') : t('reconnecting')} · {room.kind === 'channel' ? t('announcement_channel') : t('group_chats')}
            {room.is_archived && ` · ${t('archived_readonly')}`}
          </small>
        </div>
      </div>
      <div className="conv-scroll">
        <div className="conv-inner">
          {messages.length === 0 && <div className="date-chip">{t('no_data')}</div>}
          {grouped.map((group) => (
            <div key={group.day}>
              <div className="date-chip">{fmtDate(group.items[0].created_at, lang)}</div>
              {group.items.map((m) => {
                const mine = m.author === user?.id
                return (
                  <div className={`msg-row ${mine ? 'own' : ''}`} key={m.id}>
                    {!mine && <span className="msg-av">{initialsOf(m.author_name)}</span>}
                    <div className="msg-stack">
                      <div className={`bubble ${mine ? 'b-own' : ''}`}>
                        {!mine && <div className="msg-name">{m.author_name}</div>}
                        {editingId === m.id ? (
                          <div>
                            <textarea className="edit-area" value={editDraft} onChange={(e) => setEditDraft(e.target.value)} autoFocus rows={2} />
                            <div className="edit-foot">
                              <button className="btn" onClick={() => void saveEdit(m.id)}>{t('save')}</button>
                              <button className="btn ghost" onClick={() => setEditingId(null)}>{t('cancel')}</button>
                            </div>
                          </div>
                        ) : (
                          <div className="msg-text">{renderBody(m.body)}</div>
                        )}
                        <span className="msg-meta">
                          {fmtTime(m.created_at, lang)}
                          {m.is_edited && ` · ${t('edited_label')}`}
                        </span>
                      </div>
                      {editingId !== m.id && (mine || isAdmin) && (
                        <div className="msg-actions">
                          {mine && <button onClick={() => { setEditingId(m.id); setEditDraft(m.body) }}>{t('edit')}</button>}
                          {isAdmin && <button onClick={async () => { await deleteMessage(m.id); await load() }}>{t('delete')}</button>}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </div>
      {canWrite && !room.is_archived ? (
        <form className="composer" onSubmit={submit}>
          <div className="composer-bar">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('write_msg')} aria-label={t('write_msg')} />
            <button className="send-btn" disabled={!draft.trim()} aria-label={t('send')}>➤</button>
          </div>
        </form>
      ) : (
        <div className="composer">
          <div className="locked-bar"><span>🔒</span><span>{t('read_only_channel')}</span></div>
        </div>
      )}
    </div>
  )
}
