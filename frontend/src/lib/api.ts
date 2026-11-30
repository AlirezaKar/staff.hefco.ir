// Central API client: access token kept in memory only; refresh token lives in an
// httpOnly cookie so it is never reachable from JavaScript.
type Json = Record<string, unknown>

const BASE = (import.meta.env.VITE_API_BASE as string) || '/api'

let accessToken: string | null = null
let refreshPromise: Promise<string | null> | null = null
export const authEvents = new EventTarget()

export const setAccessToken = (t: string | null) => {
  accessToken = t
}
export const getAccessToken = () => accessToken

async function refreshAccess(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${BASE}/auth/refresh/`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    })
      .then(async (r) => {
        if (!r.ok) return null
        const data = await r.json()
        accessToken = data.access
        return data.access as string
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export class ApiError extends Error {
  status: number
  data: unknown
  constructor(status: number, message: string, data?: unknown) {
    super(message)
    this.status = status
    this.data = data
  }
}

export async function request<T = unknown>(
  path: string,
  options: RequestInit & { raw?: boolean } = {},
  retry = true,
): Promise<T> {
  const headers: Record<string, string> = { ...(options.headers as Record<string, string>) }
  const isForm = options.body instanceof FormData
  if (!isForm && options.body) headers['Content-Type'] = 'application/json'
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  const res = await fetch(`${BASE}${path}`, { ...options, credentials: 'include', headers })
  if (res.status === 401 && retry) {
    const fresh = await refreshAccess()
    if (fresh) return request<T>(path, options, false)
    authEvents.dispatchEvent(new Event('logout'))
    throw new ApiError(401, 'Session expired')
  }
  if (!res.ok) {
    let data: unknown = null
    try {
      data = await res.json()
    } catch {
      /* empty */
    }
    const message =
      (data && typeof data === 'object' && ('detail' in (data as Json) ? (data as Json).detail : null)) ||
      `Request failed (${res.status})`
    throw new ApiError(res.status, String(message), data)
  }
  if (res.status === 204) return undefined as T
  if (options.raw) return res as unknown as T
  return (await res.json()) as T
}

export const api = {
  get: <T>(p: string) => request<T>(p),
  post: <T>(p: string, body?: unknown) =>
    request<T>(p, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body ?? {}) }),
  patch: <T>(p: string, body?: unknown) =>
    request<T>(p, { method: 'PATCH', body: body instanceof FormData ? body : JSON.stringify(body ?? {}) }),
  put: <T>(p: string, body?: unknown) =>
    request<T>(p, { method: 'PUT', body: body instanceof FormData ? body : JSON.stringify(body ?? {}) }),
  del: <T>(p: string) => request<T>(p, { method: 'DELETE' }),
}

export async function login(username: string, password: string) {
  const data = await request<{ access: string; user: import('./types').User }>(
    '/auth/login/',
    { method: 'POST', body: JSON.stringify({ username, password }) },
    false,
  )
  accessToken = data.access
  return data.user
}

export async function logout() {
  try {
    await request('/auth/logout/', { method: 'POST' })
  } catch {
    /* ignore */
  }
  accessToken = null
}

// Paginated DRF responses -> array
export async function getAll<T>(path: string): Promise<T[]> {
  const data = await request<T[] | { results: T[] }>(path)
  return Array.isArray(data) ? data : data.results
}

export const wsUrl = (path: string) => {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  const token = accessToken ? `?token=${accessToken}` : ''
  return `${proto}://${location.host}${path}${token}`
}
