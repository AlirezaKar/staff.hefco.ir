import { useCallback, useEffect, useState } from 'react'
import type { Notification } from '../../../lib/types'
import { fetchNotifications, markAllRead, markRead } from '../api/notificationsApi'

export function useNotifications(pollMs = 30000) {
  const [items, setItems] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      setItems(await fetchNotifications())
    } catch {
      /* silent */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
    const id = window.setInterval(() => void load(), pollMs)
    return () => window.clearInterval(id)
  }, [load, pollMs])

  const unread = items.filter((n) => !n.is_read).length

  const readOne = useCallback(async (id: number) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    try {
      await markRead(id)
    } catch {
      /* ignore */
    }
  }, [])

  const readAll = useCallback(async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    try {
      await markAllRead()
    } catch {
      /* ignore */
    }
  }, [])

  return { items, unread, loading, readOne, readAll, reload: load }
}
