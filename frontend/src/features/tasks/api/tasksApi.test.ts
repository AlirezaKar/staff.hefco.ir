import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls: { url: string; init?: RequestInit }[] = []
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

beforeEach(() => {
  calls.length = 0
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    if (url.includes('/tasks/1/approve/')) return json({ id: 1, status: 'active' })
    if (url.includes('/tasks/1/events/')) return json([{ id: 9, change_type: 'created' }])
    if (url.includes('/tasks/1/')) return init?.method === 'PATCH' ? json({ id: 1, status: 'completed' }) : json({ id: 1 })
    return json({ count: 1, results: [{ id: 1, title: 'A', status: 'active' }] })
  }))
})

describe('tasks API contract', () => {
  it('unwraps DRF pagination for lists', async () => {
    const { fetchTasks } = await import('./tasksApi')
    const tasks = await fetchTasks({ status: 'active' })
    expect(tasks[0].title).toBe('A')
    expect(calls[0].url).toContain('status=active')
  })
  it('posts to the approve endpoint and reads the immutable event log', async () => {
    const { approveTask, fetchTaskEvents } = await import('./tasksApi')
    const approved = await approveTask(1)
    expect(approved.status).toBe('active')
    expect(calls[0].url).toContain('/tasks/1/approve/')
    expect(calls[0].init?.method).toBe('POST')
    const events = await fetchTaskEvents(1)
    expect(events[0].change_type).toBe('created')
  })
  it('patches status changes rather than inventing new endpoints', async () => {
    const { setTaskStatus } = await import('./tasksApi')
    const task = await setTaskStatus(1, 'completed')
    expect(task.status).toBe('completed')
    expect(calls[0].init?.method).toBe('PATCH')
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ status: 'completed' })
  })
})
