// The access token lives in memory only; the refresh token is an HttpOnly cookie.
let token = ''

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

const send = (path: string, method: string, body?: unknown) =>
  fetch(`/api/v1${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })

export async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  let res = await send(path, method, body)
  if (res.status === 401 && path !== '/auth/login') {
    const renewed = await send('/auth/refresh', 'POST')
    if (renewed.ok) {
      token = (await renewed.json()).access_token
      res = await send(path, method, body)
    }
  }
  if (!res.ok) {
    const detail = await res.json().then(
      (d) => d.detail,
      () => null,
    )
    throw new ApiError(
      res.status,
      typeof detail === 'string'
        ? detail
        : Array.isArray(detail)
          ? detail
              .map((d) => `${d.loc.slice(1).join('.')}: ${d.msg}`)
              .join('; ')
          : 'Request failed. Is the backend running?',
    )
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

export async function login(body: { username: string; password: string }) {
  token = (await api<{ access_token: string }>('/auth/login', 'POST', body))
    .access_token
}

export const clearToken = () => {
  token = ''
}
