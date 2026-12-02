import { useCallback, useEffect, useState } from 'react'
import type { Task } from '../../../lib/types'
import { fetchTasks } from '../api/tasksApi'

export function useTasks(params: Record<string, string | number | undefined> = {}) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const key = JSON.stringify(params)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setTasks(await fetchTasks(JSON.parse(key)))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load tasks')
    } finally {
      setLoading(false)
    }
  }, [key])

  useEffect(() => {
    void reload()
  }, [reload])

  return { tasks, loading, error, reload, setTasks }
}
